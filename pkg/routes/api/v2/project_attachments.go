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

	"code.vikunja.io/api/pkg/db"
	"code.vikunja.io/api/pkg/models"
	webfiles "code.vikunja.io/api/pkg/web/files"
	"code.vikunja.io/api/pkg/web/handler"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humaecho"
)

// models.ProjectAttachment.ReadAll returns []*models.ProjectAttachment.
type projectAttachmentListBody struct {
	Body Paginated[*models.ProjectAttachment]
}

type projectAttachmentUploadInput struct {
	ProjectID int64 `path:"project" doc:"The id of the project to add the files to."`
	RawBody   huma.MultipartFormFiles[struct {
		Files     []huma.FormFile `form:"files" required:"true" doc:"One or more files to upload. Send multiple parts under the same \"files\" field to upload several at once."`
		IsPrivate bool            `form:"is_private" doc:"true: only you see these files, and read access to the project is enough. false (default): everyone who can read the project sees them, and uploading needs write access."`
	}]
}

type projectAttachmentUploadBody struct {
	Body *webfiles.ProjectAttachmentUploadResult
}

// RegisterProjectAttachmentRoutes wires the files area of a project onto the Huma API.
func RegisterProjectAttachmentRoutes(api huma.API) {
	tags := []string{"project_attachments"}

	Register(api, huma.Operation{
		OperationID: "project-attachments-list",
		Summary:     "List the files of a project",
		Description: "Returns the metadata of the project's shared files plus the requesting user's own private files, newest first, paginated. Requires read access to the project. The bytes are fetched from the download endpoint.",
		Method:      http.MethodGet,
		Path:        "/projects/{project}/attachments",
		Tags:        tags,
	}, projectAttachmentsList)

	Register(api, withUploadLimits(huma.Operation{
		OperationID: "project-attachments-upload",
		Summary:     "Upload files to a project",
		Description: "Uploads one or more files via multipart/form-data under the \"files\" field, all with the visibility given in \"is_private\". Shared files need write access to the project; private files need only read access, and link shares cannot upload them. Each file is processed independently: a file that fails (for example, exceeding the configured size limit) is reported in the errors list while the others still succeed, so the request returns 201 even on a partial upload.",
		Method:      http.MethodPost,
		Path:        "/projects/{project}/attachments",
		Tags:        tags,
	}), projectAttachmentsUpload)

	Register(api, huma.Operation{
		OperationID: "project-attachments-download",
		Summary:     "Download a file of a project",
		Description: "Returns the raw bytes of one file. Requires read access to the project. Someone else's private file answers 404.",
		Method:      http.MethodGet,
		Path:        "/projects/{project}/attachments/{attachment}",
		Tags:        tags,
		Responses: map[string]*huma.Response{
			"default": defaultErrorResponse(api),
			"200": {
				Description: "The file bytes. The Content-Type header carries the file's mime type.",
				Content: map[string]*huma.MediaType{
					"application/octet-stream": {
						Schema: &huma.Schema{Type: huma.TypeString, Format: "binary"},
					},
				},
			},
		},
	}, projectAttachmentsDownload)

	Register(api, huma.Operation{
		OperationID: "project-attachments-delete",
		Summary:     "Delete a file of a project",
		Description: "Deletes one file and its stored bytes. A shared file needs write access to the project; a private file can only be deleted by its uploader.",
		Method:      http.MethodDelete,
		Path:        "/projects/{project}/attachments/{attachment}",
		Tags:        tags,
	}, projectAttachmentsDelete)
}

func init() { AddRouteRegistrar(RegisterProjectAttachmentRoutes) }

func projectAttachmentsList(ctx context.Context, in *struct {
	ProjectID int64 `path:"project" doc:"The id of the project whose files to list."`
	ListParams
}) (*projectAttachmentListBody, error) {
	a, err := authFromCtx(ctx)
	if err != nil {
		return nil, err
	}
	result, _, total, err := handler.DoReadAll(ctx, &models.ProjectAttachment{ProjectID: in.ProjectID}, a, in.Q, in.Page, in.PerPage)
	if err != nil {
		return nil, translateDomainError(err)
	}
	items, ok := result.([]*models.ProjectAttachment)
	if !ok {
		return nil, fmt.Errorf("projectAttachments.ReadAll returned unexpected type %T (expected []*models.ProjectAttachment)", result)
	}
	return &projectAttachmentListBody{Body: NewPaginated(items, total, in.Page, in.PerPage)}, nil
}

// projectAttachmentsUpload owns auth, the session and the permission check
// because there is no handler.Do* for multipart uploads.
func projectAttachmentsUpload(ctx context.Context, in *projectAttachmentUploadInput) (*projectAttachmentUploadBody, error) {
	a, err := authFromCtx(ctx)
	if err != nil {
		return nil, err
	}

	s := db.NewSession()
	defer s.Close()

	form := in.RawBody.Data()
	uploads := make([]*models.AttachmentToUpload, 0, len(form.Files))
	for _, file := range form.Files {
		uploads = append(uploads, &models.AttachmentToUpload{Reader: file, Filename: file.Filename, Size: uint64(file.Size)})
	}

	success, failures, err := models.UploadProjectAttachments(s, a, in.ProjectID, form.IsPrivate, uploads)
	if err != nil {
		_ = s.Rollback()
		return nil, translateDomainError(err)
	}
	if err := s.Commit(); err != nil {
		_ = s.Rollback()
		return nil, translateDomainError(err)
	}

	return &projectAttachmentUploadBody{Body: webfiles.BuildProjectAttachmentUploadResult(success, failures)}, nil
}

func projectAttachmentsDownload(ctx context.Context, in *struct {
	ProjectID    int64 `path:"project" doc:"The id of the project the file belongs to."`
	AttachmentID int64 `path:"attachment" doc:"The id of the file to download."`
}) (*huma.StreamResponse, error) {
	a, err := authFromCtx(ctx)
	if err != nil {
		return nil, err
	}

	file, err := models.GetProjectAttachmentForDownload(a, in.ProjectID, in.AttachmentID)
	if err != nil {
		return nil, translateDomainError(err)
	}

	return &huma.StreamResponse{Body: func(hctx huma.Context) {
		defer func() { _ = file.File.Close() }()
		c := humaecho.Unwrap(hctx)
		webfiles.WriteFileDownload((*c).Response(), (*c).Request(), file)
	}}, nil
}

func projectAttachmentsDelete(ctx context.Context, in *struct {
	ProjectID    int64 `path:"project" doc:"The id of the project the file belongs to."`
	AttachmentID int64 `path:"attachment" doc:"The id of the file to delete."`
}) (*emptyBody, error) {
	a, err := authFromCtx(ctx)
	if err != nil {
		return nil, err
	}
	if err := handler.DoDelete(ctx, &models.ProjectAttachment{ID: in.AttachmentID, ProjectID: in.ProjectID}, a); err != nil {
		return nil, translateDomainError(err)
	}
	return &emptyBody{}, nil
}
