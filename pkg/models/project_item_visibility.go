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

	"xorm.io/builder"
	"xorm.io/xorm"
)

// Project notes and project attachments share one visibility model:
//
//   - A shared item is visible to everyone who can read the project. Creating,
//     changing or deleting it needs write access to the project.
//   - A private item is visible only to the user who created it. It is personal,
//     so read access to the project is enough to create, change or delete it.
//     Link shares cannot own private items.

// canCreateProjectItem checks whether a can add an item with the given visibility to the project.
func canCreateProjectItem(s *xorm.Session, a web.Auth, projectID int64, isPrivate bool) (bool, error) {
	p := &Project{ID: projectID}
	if !isPrivate {
		return p.CanWrite(s, a)
	}
	if _, isLinkShare := a.(*LinkSharing); isLinkShare {
		return false, nil
	}
	can, _, err := p.CanRead(s, a)
	return can, err
}

// canSeeProjectItem checks whether a may see an item of the project. The
// returned permission is the one a has on the project.
func canSeeProjectItem(s *xorm.Session, a web.Auth, projectID int64, isPrivate bool, createdByID int64) (bool, int, error) {
	if isPrivate && createdByID != a.GetID() {
		return false, 0, nil
	}
	p := &Project{ID: projectID}
	return p.CanRead(s, a)
}

// canModifyProjectItem checks whether a may change or delete an existing item of the project.
func canModifyProjectItem(s *xorm.Session, a web.Auth, projectID int64, isPrivate bool, createdByID int64) (bool, error) {
	if isPrivate {
		can, _, err := canSeeProjectItem(s, a, projectID, isPrivate, createdByID)
		return can, err
	}
	p := &Project{ID: projectID}
	return p.CanWrite(s, a)
}

// visibleProjectItemsCond limits a query to the items of a project a can see.
func visibleProjectItemsCond(projectID int64, a web.Auth) builder.Cond {
	return builder.And(
		builder.Eq{"project_id": projectID},
		builder.Or(
			builder.Eq{"is_private": false},
			builder.Eq{"created_by_id": a.GetID()},
		),
	)
}
