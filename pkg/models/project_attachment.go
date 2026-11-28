// Vikunja is a to-do list application to facilitate your life.
// Copyright 2018-present Vikunja and contributors. All rights reserved.
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

package models

import (
	"io"
	"time"

	"code.vikunja.io/api/pkg/db"
	"code.vikunja.io/api/pkg/files"
	"code.vikunja.io/api/pkg/user"
	"code.vikunja.io/api/pkg/web"

	"xorm.io/builder"
	"xorm.io/xorm"
)

// ProjectAttachment is a file in the files area of a project.
type ProjectAttachment struct {
	ID        int64 `xorm:"bigint autoincr not null unique pk" json:"id" param:"attachment" readOnly:"true" doc:"The unique, numeric id of this attachment."`
	ProjectID int64 `xorm:"bigint not null index" json:"project_id" param:"project" readOnly:"true" doc:"The id of the project this attachment belongs to. Taken from the URL, not the body."`
	FileID    int64 `xorm:"bigint not null index" json:"-"`
	// Whether only the uploader can see this file.
	IsPrivate bool `xorm:"not null default false" json:"is_private" readOnly:"true" doc:"true: only the uploader sees this file. false: everyone who can read the project sees it. Set on upload."`

	CreatedByID int64      `xorm:"bigint not null index" json:"-"`
	CreatedBy   *user.User `xorm:"-" json:"created_by" readOnly:"true" doc:"The user who uploaded this file."`

	File *files.File `xorm:"-" json:"file" readOnly:"true" doc:"Metadata of the uploaded file (name, mime type, size). The bytes are fetched from the download endpoint, not this field."`

	Created time.Time `xorm:"created not null" json:"created" readOnly:"true" doc:"A timestamp when this file was uploaded. You cannot change this value."`

	web.CRUDable    `xorm:"-" json:"-"`
	web.Permissions `xorm:"-" json:"-"`
}

// TableName returns the table name for project attachments
func (*ProjectAttachment) TableName() string {
	return "project_attachments"
}

func getProjectAttachmentSimple(s *xorm.Session, pa *ProjectAttachment) error {
	cond := builder.Eq{"id": pa.ID}
	if pa.ProjectID != 0 {
		cond["project_id"] = pa.ProjectID
	}
	exists, err := s.Where(cond).NoAutoCondition().Get(pa)
	if err != nil {
		return err
	}
	if !exists {
		return ErrProjectAttachmentDoesNotExist{ID: pa.ID, ProjectID: pa.ProjectID}
	}
	return nil
}

// UploadProjectAttachments checks that a may add files with the given visibility
// to the project, then stores each file, collecting per-file failures rather
// than aborting. The caller owns the session and the commit.
func UploadProjectAttachments(s *xorm.Session, a web.Auth, projectID int64, isPrivate bool, uploads []*AttachmentToUpload) (success []*ProjectAttachment, failures []error, err error) {
	pa := &ProjectAttachment{ProjectID: projectID, IsPrivate: isPrivate}
	can, err := pa.CanCreate(s, a)
	if err != nil {
		return nil, nil, err
	}
	if !can {
		return nil, nil, ErrGenericForbidden{}
	}

	createdBy, err := GetUserOrLinkShareUser(s, a)
	if err != nil {
		return nil, nil, err
	}

	for _, upload := range uploads {
		attachment := &ProjectAttachment{ProjectID: projectID, IsPrivate: isPrivate, CreatedBy: createdBy, CreatedByID: createdBy.ID}
		if err := attachment.store(s, upload.Reader, upload.Filename, upload.Size, a); err != nil {
			failures = append(failures, err)
			continue
		}
		success = append(success, attachment)
	}
	return success, failures, nil
}

func (pa *ProjectAttachment) store(s *xorm.Session, f io.ReadSeeker, realname string, realsize uint64, a web.Auth) error {
	file, err := files.CreateWithSession(s, f, realname, realsize, a)
	if err != nil {
		return err
	}
	pa.File = file
	pa.FileID = file.ID

	if _, err := s.Insert(pa); err != nil {
		if err2 := file.Delete(s); err2 != nil {
			return err2
		}
		return err
	}
	return nil
}

// GetProjectAttachmentForDownload returns the attachment's file, opened for reading. The caller must close it.
// Returns ErrGenericForbidden on denied access.
func GetProjectAttachmentForDownload(a web.Auth, projectID, attachmentID int64) (*files.File, error) {
	pa, err := readProjectAttachment(a, projectID, attachmentID)
	if err != nil {
		return nil, err
	}
	if err := pa.File.LoadFileByID(); err != nil {
		return nil, err
	}
	return pa.File, nil
}

// Owns its own session and commits it before the caller touches storage so no pool connection is held.
func readProjectAttachment(a web.Auth, projectID, attachmentID int64) (*ProjectAttachment, error) {
	s := db.NewSession()
	defer s.Close()

	pa := &ProjectAttachment{ID: attachmentID, ProjectID: projectID}
	can, _, err := pa.CanRead(s, a)
	if err != nil {
		_ = s.Rollback()
		return nil, err
	}
	if !can {
		_ = s.Rollback()
		return nil, ErrGenericForbidden{}
	}
	if err := pa.ReadOne(s, a); err != nil {
		_ = s.Rollback()
		return nil, err
	}
	if err := s.Commit(); err != nil {
		_ = s.Rollback()
		return nil, err
	}
	return pa, nil
}

// ReadOne loads the file metadata and uploader. CanRead already loaded the row.
func (pa *ProjectAttachment) ReadOne(s *xorm.Session, _ web.Auth) error {
	pa.File = &files.File{ID: pa.FileID}
	if err := pa.File.LoadFileMetaByID(s); err != nil {
		return err
	}
	users, err := getUsersOrLinkSharesFromIDs(s, []int64{pa.CreatedByID})
	if err != nil {
		return err
	}
	pa.CreatedBy = users[pa.CreatedByID]
	return nil
}

// ReadAll returns the files of a project the user can see, newest first.
func (pa *ProjectAttachment) ReadAll(s *xorm.Session, a web.Auth, _ string, page int, perPage int) (result interface{}, resultCount int, numberOfTotalItems int64, err error) {
	p := &Project{ID: pa.ProjectID}
	canRead, _, err := p.CanRead(s, a)
	if err != nil {
		return nil, 0, 0, err
	}
	if !canRead {
		return nil, 0, 0, ErrGenericForbidden{}
	}

	cond := visibleProjectItemsCond(pa.ProjectID, a)

	attachments := []*ProjectAttachment{}
	query := s.Where(cond).OrderBy("created DESC, id DESC")
	limit, start := getLimitFromPageIndex(page, perPage)
	if limit > 0 {
		query = query.Limit(limit, start)
	}
	if err = query.Find(&attachments); err != nil {
		return nil, 0, 0, err
	}

	if len(attachments) > 0 {
		fileIDs := make([]int64, 0, len(attachments))
		userIDs := make([]int64, 0, len(attachments))
		for _, r := range attachments {
			fileIDs = append(fileIDs, r.FileID)
			userIDs = append(userIDs, r.CreatedByID)
		}

		fs := make(map[int64]*files.File)
		if err = s.In("id", fileIDs).Find(&fs); err != nil {
			return nil, 0, 0, err
		}
		users, err := getUsersOrLinkSharesFromIDs(s, userIDs)
		if err != nil {
			return nil, 0, 0, err
		}
		for _, r := range attachments {
			r.CreatedBy = users[r.CreatedByID]
			r.File = fs[r.FileID]
		}
	}

	numberOfTotalItems, err = s.Where(cond).Count(&ProjectAttachment{})
	return attachments, len(attachments), numberOfTotalItems, err
}

// Delete removes an attachment and its file. CanDelete already loaded the row.
func (pa *ProjectAttachment) Delete(s *xorm.Session, _ web.Auth) error {
	if _, err := s.Where("id = ? AND project_id = ?", pa.ID, pa.ProjectID).NoAutoCondition().Delete(&ProjectAttachment{}); err != nil {
		return err
	}
	file := &files.File{ID: pa.FileID}
	err := file.Delete(s)
	if err != nil && files.IsErrFileDoesNotExist(err) {
		return nil
	}
	return err
}

// deleteProjectItems removes the notes and files of a project that is being purged.
func deleteProjectItems(s *xorm.Session, projectID int64) error {
	if _, err := s.Where("project_id = ?", projectID).Delete(&ProjectNote{}); err != nil {
		return err
	}

	attachments := []*ProjectAttachment{}
	if err := s.Where("project_id = ?", projectID).Find(&attachments); err != nil {
		return err
	}
	for _, attachment := range attachments {
		file := &files.File{ID: attachment.FileID}
		if err := file.DeleteOnCommit(s); err != nil && !files.IsErrFileDoesNotExist(err) {
			return err
		}
	}
	_, err := s.Where("project_id = ?", projectID).Delete(&ProjectAttachment{})
	return err
}

// deleteUserPrivateProjectItems removes the private notes and files of a user that is being deleted.
func deleteUserPrivateProjectItems(s *xorm.Session, userID int64) error {
	cond := builder.Eq{"created_by_id": userID, "is_private": true}
	if _, err := s.Where(cond).Delete(&ProjectNote{}); err != nil {
		return err
	}

	attachments := []*ProjectAttachment{}
	if err := s.Where(cond).Find(&attachments); err != nil {
		return err
	}
	for _, attachment := range attachments {
		file := &files.File{ID: attachment.FileID}
		if err := file.DeleteOnCommit(s); err != nil && !files.IsErrFileDoesNotExist(err) {
			return err
		}
	}
	_, err := s.Where(cond).Delete(&ProjectAttachment{})
	return err
}
