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

package webtests

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"

	"code.vikunja.io/api/pkg/models"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// Fixtures: user1 owns project 1 and has read access to project 3; user13
// has no access to either. See pkg/db/fixtures/project_notes.yml and
// project_attachments.yml.

func projectItemIDs(t *testing.T, body []byte) []int64 {
	t.Helper()
	var resp struct {
		Items []struct {
			ID int64 `json:"id"`
		} `json:"items"`
	}
	require.NoError(t, json.Unmarshal(body, &resp), "body: %s", body)
	ids := []int64{}
	for _, item := range resp.Items {
		ids = append(ids, item.ID)
	}
	return ids
}

func TestHumaProjectNotes(t *testing.T) {
	t.Run("List hides other users' private notes", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		rec := humaRequest(t, e, http.MethodGet, "/api/v2/projects/3/notes", "", humaTokenFor(t, &testuser1), "")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())
		assert.ElementsMatch(t, []int64{3, 5}, projectItemIDs(t, rec.Body.Bytes()))
	})
	t.Run("List without project access", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		rec := humaRequest(t, e, http.MethodGet, "/api/v2/projects/1/notes", "", humaTokenFor(t, &testuser13), "")
		assert.Equal(t, http.StatusForbidden, rec.Code, "body: %s", rec.Body.String())
	})
	t.Run("Read", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		token := humaTokenFor(t, &testuser1)
		rec := humaRequest(t, e, http.MethodGet, "/api/v2/projects/1/notes/2", "", token, "")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())
		assert.Contains(t, rec.Body.String(), `"is_private":true`)
		assert.Contains(t, rec.Body.String(), `"max_permission":2`)

		rec = humaRequest(t, e, http.MethodGet, "/api/v2/projects/3/notes/4", "", token, "")
		assert.Equal(t, http.StatusNotFound, rec.Code, "someone else's private note must read as missing; body: %s", rec.Body.String())
	})
	t.Run("Create private note with read access", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		token := humaTokenFor(t, &testuser1)
		rec := humaRequest(t, e, http.MethodPost, "/api/v2/projects/3/notes", `{"title":"Mine","content":"<p>x</p>","is_private":true}`, token, "")
		require.Equal(t, http.StatusCreated, rec.Code, "body: %s", rec.Body.String())
		assert.Contains(t, rec.Body.String(), `"title":"Mine"`)

		rec = humaRequest(t, e, http.MethodPost, "/api/v2/projects/3/notes", `{"title":"Shared","is_private":false}`, token, "")
		assert.Equal(t, http.StatusForbidden, rec.Code, "a shared note needs write access; body: %s", rec.Body.String())
	})
	t.Run("Create without project access", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		rec := humaRequest(t, e, http.MethodPost, "/api/v2/projects/1/notes", `{"title":"Nope","is_private":true}`, humaTokenFor(t, &testuser13), "")
		assert.Equal(t, http.StatusForbidden, rec.Code, "body: %s", rec.Body.String())
	})
	t.Run("Patch keeps the other fields", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		token := humaTokenFor(t, &testuser1)
		rec := humaRequest(t, e, http.MethodPatch, "/api/v2/projects/1/notes/1", `{"title":"Renamed"}`, token, "application/merge-patch+json")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())

		rec = humaRequest(t, e, http.MethodGet, "/api/v2/projects/1/notes/1", "", token, "")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())
		assert.Contains(t, rec.Body.String(), `"title":"Renamed"`)
		assert.Contains(t, rec.Body.String(), "Visible to everyone in project 1")
	})
	t.Run("Patch the colour", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		token := humaTokenFor(t, &testuser1)
		rec := humaRequest(t, e, http.MethodPatch, "/api/v2/projects/1/notes/1", `{"color":"blue"}`, token, "application/merge-patch+json")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())

		rec = humaRequest(t, e, http.MethodGet, "/api/v2/projects/1/notes/1", "", token, "")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())
		assert.Contains(t, rec.Body.String(), `"color":"blue"`)
		assert.Contains(t, rec.Body.String(), `"title":"Shared note"`)
	})
	t.Run("Colour outside the palette", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		rec := humaRequest(t, e, http.MethodPost, "/api/v2/projects/1/notes", `{"title":"Red","color":"red"}`, humaTokenFor(t, &testuser1), "")
		assert.Equal(t, http.StatusBadRequest, rec.Code, "body: %s", rec.Body.String())
		assert.Contains(t, rec.Body.String(), `"code":3024`)
	})
	t.Run("Update shared note with read access", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		rec := humaRequest(t, e, http.MethodPut, "/api/v2/projects/3/notes/3", `{"title":"Edited"}`, humaTokenFor(t, &testuser1), "")
		assert.Equal(t, http.StatusForbidden, rec.Code, "body: %s", rec.Body.String())
	})
	t.Run("Delete", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		token := humaTokenFor(t, &testuser1)
		rec := humaRequest(t, e, http.MethodDelete, "/api/v2/projects/3/notes/5", "", token, "")
		require.Equal(t, http.StatusNoContent, rec.Code, "own private note; body: %s", rec.Body.String())

		rec = humaRequest(t, e, http.MethodDelete, "/api/v2/projects/3/notes/4", "", token, "")
		assert.Equal(t, http.StatusNotFound, rec.Code, "someone else's private note; body: %s", rec.Body.String())
	})
}

func uploadProjectFile(t *testing.T, projectID int64, isPrivate string, token string) *httptest.ResponseRecorder {
	t.Helper()
	e, err := setupTestEnv()
	require.NoError(t, err)
	return uploadProjectFileWith(t, e, projectID, isPrivate, token)
}

func uploadProjectFileWith(t *testing.T, e interface {
	ServeHTTP(http.ResponseWriter, *http.Request)
}, projectID int64, isPrivate string, token string) *httptest.ResponseRecorder {
	t.Helper()
	buf := &bytes.Buffer{}
	w := multipart.NewWriter(buf)
	fw, err := w.CreateFormFile("files", "plan.txt")
	require.NoError(t, err)
	_, err = fw.Write([]byte("project plan"))
	require.NoError(t, err)
	if isPrivate != "" {
		require.NoError(t, w.WriteField("is_private", isPrivate))
	}
	require.NoError(t, w.Close())

	req := httptest.NewRequest(http.MethodPost, "/api/v2/projects/"+strconv.FormatInt(projectID, 10)+"/attachments", buf)
	req.Header.Set("Content-Type", w.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+token)
	rec := httptest.NewRecorder()
	e.ServeHTTP(rec, req)
	return rec
}

func TestHumaProjectAttachments(t *testing.T) {
	t.Run("List hides other users' private files", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		rec := humaRequest(t, e, http.MethodGet, "/api/v2/projects/3/attachments", "", humaTokenFor(t, &testuser1), "")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())
		assert.Equal(t, []int64{3}, projectItemIDs(t, rec.Body.Bytes()))
	})
	t.Run("List without project access", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		rec := humaRequest(t, e, http.MethodGet, "/api/v2/projects/1/attachments", "", humaTokenFor(t, &testuser13), "")
		assert.Equal(t, http.StatusForbidden, rec.Code, "body: %s", rec.Body.String())
	})
	t.Run("Upload, download and delete a private file", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		token := humaTokenFor(t, &testuser1)

		rec := uploadProjectFileWith(t, e, 3, "true", token)
		require.Equal(t, http.StatusCreated, rec.Code, "private upload with read access; body: %s", rec.Body.String())
		var resp struct {
			Success []*models.ProjectAttachment `json:"success"`
		}
		require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &resp))
		require.Len(t, resp.Success, 1)
		assert.True(t, resp.Success[0].IsPrivate)
		id := strconv.FormatInt(resp.Success[0].ID, 10)

		rec = humaRequest(t, e, http.MethodGet, "/api/v2/projects/3/attachments/"+id, "", token, "")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())
		assert.Equal(t, "project plan", rec.Body.String())

		rec = humaRequest(t, e, http.MethodGet, "/api/v2/projects/3/attachments/"+id, "", humaTokenFor(t, &testuser13), "")
		assert.NotEqual(t, http.StatusOK, rec.Code, "unrelated user must not download it")

		rec = humaRequest(t, e, http.MethodDelete, "/api/v2/projects/3/attachments/"+id, "", token, "")
		assert.Equal(t, http.StatusNoContent, rec.Code, "body: %s", rec.Body.String())
	})
	t.Run("Shared upload needs write access", func(t *testing.T) {
		rec := uploadProjectFile(t, 3, "", humaTokenFor(t, &testuser1))
		assert.Equal(t, http.StatusForbidden, rec.Code, "body: %s", rec.Body.String())

		rec = uploadProjectFile(t, 1, "false", humaTokenFor(t, &testuser1))
		assert.Equal(t, http.StatusCreated, rec.Code, "body: %s", rec.Body.String())
	})
	t.Run("Upload without project access", func(t *testing.T) {
		rec := uploadProjectFile(t, 1, "true", humaTokenFor(t, &testuser13))
		assert.Equal(t, http.StatusForbidden, rec.Code, "body: %s", rec.Body.String())
	})
	t.Run("Someone else's private file reads as missing", func(t *testing.T) {
		e, err := setupTestEnv()
		require.NoError(t, err)
		rec := humaRequest(t, e, http.MethodDelete, "/api/v2/projects/3/attachments/2", "", humaTokenFor(t, &testuser1), "")
		assert.Equal(t, http.StatusNotFound, rec.Code, "body: %s", rec.Body.String())
	})
}
