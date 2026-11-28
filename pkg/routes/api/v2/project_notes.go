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

package apiv2

import (
	"context"
	"fmt"
	"net/http"

	"code.vikunja.io/api/pkg/models"
	"code.vikunja.io/api/pkg/web/handler"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/conditional"
)

type projectNoteListBody struct {
	Body Paginated[*models.ProjectNote]
}

// RegisterProjectNoteRoutes wires the notes area of a project onto the Huma API.
func RegisterProjectNoteRoutes(api huma.API) {
	tags := []string{"project_notes"}

	Register(api, huma.Operation{
		OperationID: "project-notes-list",
		Summary:     "List the notes of a project",
		Description: "Returns the project's shared notes plus the requesting user's own private notes, most recently updated first, paginated. Requires read access to the project. q matches the title.",
		Method:      http.MethodGet,
		Path:        "/projects/{project}/notes",
		Tags:        tags,
	}, projectNotesList)

	Register(api, huma.Operation{
		OperationID: "project-notes-read",
		Summary:     "Get a note of a project",
		Description: "Returns one note. Someone else's private note answers 404. Sends an ETag; pass it as If-None-Match on a later read to get a 304 Not Modified.",
		Method:      http.MethodGet,
		Path:        "/projects/{project}/notes/{note}",
		Tags:        tags,
	}, projectNotesRead)

	Register(api, huma.Operation{
		OperationID: "project-notes-create",
		Summary:     "Create a note in a project",
		Description: "Adds a note to the project, created by the authenticated user. A shared note (is_private=false) needs write access to the project; a private note needs only read access. Link shares cannot create private notes.",
		Method:      http.MethodPost,
		Path:        "/projects/{project}/notes",
		Tags:        tags,
	}, projectNotesCreate)

	Register(api, huma.Operation{
		OperationID: "project-notes-update",
		Summary:     "Update a note of a project",
		Description: "Replaces a note's title and content. Changing a shared note needs write access to the project; a private note can only be changed by its creator. Only the creator can change is_private; for anyone else the stored value is kept. Use PATCH for a partial update.",
		Method:      http.MethodPut,
		Path:        "/projects/{project}/notes/{note}",
		Tags:        tags,
	}, projectNotesUpdate)

	Register(api, huma.Operation{
		OperationID: "project-notes-delete",
		Summary:     "Delete a note of a project",
		Description: "Deleting a shared note needs write access to the project; a private note can only be deleted by its creator.",
		Method:      http.MethodDelete,
		Path:        "/projects/{project}/notes/{note}",
		Tags:        tags,
	}, projectNotesDelete)
}

func init() { AddRouteRegistrar(RegisterProjectNoteRoutes) }

func projectNotesList(ctx context.Context, in *struct {
	ProjectID int64  `path:"project" doc:"The id of the project whose notes to list."`
	Format    string `query:"format" enum:"html,markdown" doc:"How rich-text fields are exchanged. See the API description."`
	ListParams
}) (*projectNoteListBody, error) {
	a, err := authFromCtx(ctx)
	if err != nil {
		return nil, err
	}
	result, _, total, err := handler.DoReadAll(ctx, &models.ProjectNote{ProjectID: in.ProjectID}, a, in.Q, in.Page, in.PerPage)
	if err != nil {
		return nil, translateDomainError(err)
	}
	items, ok := result.([]*models.ProjectNote)
	if !ok {
		return nil, fmt.Errorf("projectNotes.ReadAll returned unexpected type %T (expected []*models.ProjectNote)", result)
	}
	for _, n := range items {
		convertToMarkdown(ctx, &n.Content)
	}
	return &projectNoteListBody{Body: NewPaginated(items, total, in.Page, in.PerPage)}, nil
}

type projectNoteReadBody struct {
	models.ProjectNote
	MaxPermission models.Permission `json:"max_permission" readOnly:"true" doc:"The maximum permission the requesting user has on the note's project (0=read, 1=read/write, 2=admin). A private note can always be changed by its creator, even with read access."`
}

func projectNotesRead(ctx context.Context, in *struct {
	ProjectID int64  `path:"project"`
	ID        int64  `path:"note"`
	Format    string `query:"format" enum:"html,markdown" doc:"How rich-text fields are exchanged. See the API description."`
	conditional.Params
}) (*singleReadBody[projectNoteReadBody], error) {
	a, err := authFromCtx(ctx)
	if err != nil {
		return nil, err
	}
	note := &models.ProjectNote{ID: in.ID, ProjectID: in.ProjectID}
	maxPermission, err := handler.DoReadOne(ctx, note, a)
	if err != nil {
		return nil, translateDomainError(err)
	}
	body := &projectNoteReadBody{ProjectNote: *note, MaxPermission: models.Permission(maxPermission)}
	convertToMarkdown(ctx, &body.Content)
	return conditionalReadResponse(&in.Params, body, note.Updated, maxPermission)
}

func projectNotesCreate(ctx context.Context, in *struct {
	ProjectID int64  `path:"project"`
	Format    string `query:"format" enum:"html,markdown" doc:"How rich-text fields are exchanged. See the API description."`
	Body      models.ProjectNote
}) (*singleBody[models.ProjectNote], error) {
	a, err := authFromCtx(ctx)
	if err != nil {
		return nil, err
	}
	in.Body.ProjectID = in.ProjectID // URL wins over body
	if err := convertToHTML(ctx, &in.Body.Content); err != nil {
		return nil, translateDomainError(err)
	}
	if err := handler.DoCreate(ctx, &in.Body, a); err != nil {
		return nil, translateDomainError(err)
	}
	convertToMarkdown(ctx, &in.Body.Content)
	return &singleBody[models.ProjectNote]{Body: &in.Body}, nil
}

// Body matches the read shape so AutoPatch's GET→PUT echo of max_permission validates.
func projectNotesUpdate(ctx context.Context, in *struct {
	ProjectID int64  `path:"project"`
	ID        int64  `path:"note"`
	Format    string `query:"format" enum:"html,markdown" doc:"How rich-text fields are exchanged. See the API description."`
	Body      projectNoteReadBody
}) (*singleBody[models.ProjectNote], error) {
	a, err := authFromCtx(ctx)
	if err != nil {
		return nil, err
	}
	note := &in.Body.ProjectNote
	note.ID = in.ID               // URL wins over body
	note.ProjectID = in.ProjectID // parent from the path scopes the update
	if err := convertToHTML(ctx, &note.Content); err != nil {
		return nil, translateDomainError(err)
	}
	if err := handler.DoUpdate(ctx, note, a); err != nil {
		return nil, translateDomainError(err)
	}
	convertToMarkdown(ctx, &note.Content)
	return &singleBody[models.ProjectNote]{Body: note}, nil
}

func projectNotesDelete(ctx context.Context, in *struct {
	ProjectID int64 `path:"project"`
	ID        int64 `path:"note"`
}) (*emptyBody, error) {
	a, err := authFromCtx(ctx)
	if err != nil {
		return nil, err
	}
	if err := handler.DoDelete(ctx, &models.ProjectNote{ID: in.ID, ProjectID: in.ProjectID}, a); err != nil {
		return nil, translateDomainError(err)
	}
	return &emptyBody{}, nil
}
