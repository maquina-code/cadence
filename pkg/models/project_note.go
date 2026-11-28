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
	"slices"
	"time"

	"code.vikunja.io/api/pkg/db"
	"code.vikunja.io/api/pkg/user"
	"code.vikunja.io/api/pkg/web"

	"xorm.io/builder"
	"xorm.io/xorm"
)

// ProjectNote is a note in the notes area of a project.
type ProjectNote struct {
	ID        int64  `xorm:"bigint autoincr not null unique pk" json:"id" param:"note" readOnly:"true" doc:"The unique, numeric id of this note."`
	ProjectID int64  `xorm:"bigint not null index" json:"project_id" param:"project" readOnly:"true" doc:"The id of the project this note belongs to. Taken from the URL, not the body."`
	Title     string `xorm:"varchar(250) not null" json:"title" valid:"required,runelength(1|250)" minLength:"1" maxLength:"250" doc:"The title of the note."`
	Content   string `xorm:"text null" json:"content" valid:"dbtext" doc:"The body of the note. May contain HTML."`
	// A name from the sticky-note palette, not a hex value: clients pick the shade per theme.
	Color string `xorm:"varchar(20) not null default ''" json:"color" maxLength:"20" doc:"The colour of the note: one of yellow, orange, pink, purple, blue or green. Empty leaves the choice to the client."`
	// Whether only the creator can see this note.
	IsPrivate bool `xorm:"not null default false" json:"is_private" doc:"true: only the creator sees this note, and read access to the project is enough to create it. false: everyone who can read the project sees it, and changing it needs write access. Only the creator can change this value."`

	CreatedByID int64      `xorm:"bigint not null index" json:"-"`
	CreatedBy   *user.User `xorm:"-" json:"created_by" readOnly:"true" doc:"The user who created this note."`

	Created time.Time `xorm:"created not null" json:"created" readOnly:"true" doc:"A timestamp when this note was created. You cannot change this value."`
	Updated time.Time `xorm:"updated not null" json:"updated" readOnly:"true" doc:"A timestamp when this note was last updated. You cannot change this value."`

	web.CRUDable    `xorm:"-" json:"-"`
	web.Permissions `xorm:"-" json:"-"`
}

// TableName returns the table name for project notes
func (*ProjectNote) TableName() string {
	return "project_notes"
}

// getProjectNoteSimple loads the row of n.ID, scoped to n.ProjectID when it is set.
func getProjectNoteSimple(s *xorm.Session, n *ProjectNote) error {
	cond := builder.Eq{"id": n.ID}
	if n.ProjectID != 0 {
		cond["project_id"] = n.ProjectID
	}
	exists, err := s.Where(cond).NoAutoCondition().Get(n)
	if err != nil {
		return err
	}
	if !exists {
		return ErrProjectNoteDoesNotExist{ID: n.ID, ProjectID: n.ProjectID}
	}
	return nil
}

// ProjectNoteColors are the colours a note can have, besides none.
var ProjectNoteColors = []string{
	"yellow",
	"orange",
	"pink",
	"purple",
	"blue",
	"green",
}

func validateProjectNoteColor(color string) error {
	if color == "" || slices.Contains(ProjectNoteColors, color) {
		return nil
	}
	return ErrInvalidProjectNoteColor{Color: color}
}

// Create adds a note to a project
func (n *ProjectNote) Create(s *xorm.Session, a web.Auth) (err error) {
	if err := validateProjectNoteColor(n.Color); err != nil {
		return err
	}

	n.ID = 0
	n.Created = time.Time{}
	n.Updated = time.Time{}

	n.CreatedBy, err = GetUserOrLinkShareUser(s, a)
	if err != nil {
		return err
	}
	n.CreatedByID = n.CreatedBy.ID

	_, err = s.Insert(n)
	return err
}

// ReadOne returns one note. CanRead already loaded the row.
func (n *ProjectNote) ReadOne(s *xorm.Session, _ web.Auth) error {
	users, err := getUsersOrLinkSharesFromIDs(s, []int64{n.CreatedByID})
	if err != nil {
		return err
	}
	n.CreatedBy = users[n.CreatedByID]
	return nil
}

// ReadAll returns the notes of a project the user can see, newest first.
// The search string matches the title.
func (n *ProjectNote) ReadAll(s *xorm.Session, a web.Auth, search string, page int, perPage int) (result interface{}, resultCount int, numberOfTotalItems int64, err error) {
	p := &Project{ID: n.ProjectID}
	canRead, _, err := p.CanRead(s, a)
	if err != nil {
		return nil, 0, 0, err
	}
	if !canRead {
		return nil, 0, 0, ErrGenericForbidden{}
	}

	cond := visibleProjectItemsCond(n.ProjectID, a)
	if search != "" {
		cond = builder.And(cond, db.ILIKE("title", search))
	}

	notes := []*ProjectNote{}
	query := s.Where(cond).OrderBy("updated DESC, id DESC")
	limit, start := getLimitFromPageIndex(page, perPage)
	if limit > 0 {
		query = query.Limit(limit, start)
	}
	if err = query.Find(&notes); err != nil {
		return nil, 0, 0, err
	}

	userIDs := make([]int64, 0, len(notes))
	for _, note := range notes {
		userIDs = append(userIDs, note.CreatedByID)
	}
	if len(userIDs) > 0 {
		users, err := getUsersOrLinkSharesFromIDs(s, userIDs)
		if err != nil {
			return nil, 0, 0, err
		}
		for _, note := range notes {
			note.CreatedBy = users[note.CreatedByID]
		}
	}

	numberOfTotalItems, err = s.Where(cond).Count(&ProjectNote{})
	return notes, len(notes), numberOfTotalItems, err
}

// Update changes a note's title, content and, for its creator, its visibility.
func (n *ProjectNote) Update(s *xorm.Session, a web.Auth) error {
	if err := validateProjectNoteColor(n.Color); err != nil {
		return err
	}

	saved := &ProjectNote{ID: n.ID, ProjectID: n.ProjectID}
	if err := getProjectNoteSimple(s, saved); err != nil {
		return err
	}

	cols := []string{"title", "content", "color"}
	if saved.CreatedByID == a.GetID() {
		if n.IsPrivate && !saved.IsPrivate {
			// Making a note private is the same as creating a private one.
			can, err := canCreateProjectItem(s, a, saved.ProjectID, true)
			if err != nil {
				return err
			}
			if !can {
				return ErrGenericForbidden{}
			}
		}
		if !n.IsPrivate && saved.IsPrivate {
			// Sharing a note is the same as creating a shared one.
			can, err := canCreateProjectItem(s, a, saved.ProjectID, false)
			if err != nil {
				return err
			}
			if !can {
				return ErrGenericForbidden{}
			}
		}
		cols = append(cols, "is_private")
	} else {
		n.IsPrivate = saved.IsPrivate
	}

	n.ProjectID = saved.ProjectID
	n.CreatedByID = saved.CreatedByID
	n.Created = saved.Created

	if _, err := s.ID(n.ID).Cols(cols...).Update(n); err != nil {
		return err
	}

	updated := &ProjectNote{ID: n.ID}
	if err := getProjectNoteSimple(s, updated); err != nil {
		return err
	}
	n.Updated = updated.Updated
	return n.ReadOne(s, a)
}

// Delete removes a note
func (n *ProjectNote) Delete(s *xorm.Session, _ web.Auth) error {
	deleted, err := s.Where("id = ? AND project_id = ?", n.ID, n.ProjectID).NoAutoCondition().Delete(&ProjectNote{})
	if err != nil {
		return err
	}
	if deleted == 0 {
		return ErrProjectNoteDoesNotExist{ID: n.ID, ProjectID: n.ProjectID}
	}
	return nil
}
