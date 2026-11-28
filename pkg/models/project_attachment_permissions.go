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
	"code.vikunja.io/api/pkg/web"
	"xorm.io/xorm"
)

// CanRead loads the attachment into pa. Someone else's private file reads as nonexistent.
func (pa *ProjectAttachment) CanRead(s *xorm.Session, a web.Auth) (bool, int, error) {
	if err := pa.load(s, a); err != nil {
		return false, 0, err
	}
	return canSeeProjectItem(s, a, pa.ProjectID, pa.IsPrivate, pa.CreatedByID)
}

// CanCreate checks the visibility the files are uploaded with.
func (pa *ProjectAttachment) CanCreate(s *xorm.Session, a web.Auth) (bool, error) {
	return canCreateProjectItem(s, a, pa.ProjectID, pa.IsPrivate)
}

// CanDelete loads the attachment into pa.
func (pa *ProjectAttachment) CanDelete(s *xorm.Session, a web.Auth) (bool, error) {
	if err := pa.load(s, a); err != nil {
		return false, err
	}
	return canModifyProjectItem(s, a, pa.ProjectID, pa.IsPrivate, pa.CreatedByID)
}

func (pa *ProjectAttachment) load(s *xorm.Session, a web.Auth) error {
	if err := getProjectAttachmentSimple(s, pa); err != nil {
		return err
	}
	if pa.IsPrivate && pa.CreatedByID != a.GetID() {
		return ErrProjectAttachmentDoesNotExist{ID: pa.ID, ProjectID: pa.ProjectID}
	}
	return nil
}
