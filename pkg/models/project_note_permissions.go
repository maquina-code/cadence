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

// CanRead loads the note into n. Someone else's private note reads as nonexistent.
func (n *ProjectNote) CanRead(s *xorm.Session, a web.Auth) (bool, int, error) {
	if err := getProjectNoteSimple(s, n); err != nil {
		return false, 0, err
	}
	if n.IsPrivate && n.CreatedByID != a.GetID() {
		return false, 0, ErrProjectNoteDoesNotExist{ID: n.ID, ProjectID: n.ProjectID}
	}
	return canSeeProjectItem(s, a, n.ProjectID, n.IsPrivate, n.CreatedByID)
}

// CanCreate checks the visibility the note is created with.
func (n *ProjectNote) CanCreate(s *xorm.Session, a web.Auth) (bool, error) {
	return canCreateProjectItem(s, a, n.ProjectID, n.IsPrivate)
}

// CanUpdate checks the stored note, not the request body.
func (n *ProjectNote) CanUpdate(s *xorm.Session, a web.Auth) (bool, error) {
	return n.canModify(s, a)
}

// CanDelete checks the stored note.
func (n *ProjectNote) CanDelete(s *xorm.Session, a web.Auth) (bool, error) {
	return n.canModify(s, a)
}

func (n *ProjectNote) canModify(s *xorm.Session, a web.Auth) (bool, error) {
	saved := &ProjectNote{ID: n.ID, ProjectID: n.ProjectID}
	if err := getProjectNoteSimple(s, saved); err != nil {
		return false, err
	}
	if saved.IsPrivate && saved.CreatedByID != a.GetID() {
		return false, ErrProjectNoteDoesNotExist{ID: n.ID, ProjectID: n.ProjectID}
	}
	n.ProjectID = saved.ProjectID
	return canModifyProjectItem(s, a, saved.ProjectID, saved.IsPrivate, saved.CreatedByID)
}
