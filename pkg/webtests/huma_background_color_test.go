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
	"encoding/json"
	"net/http"
	"testing"

	"code.vikunja.io/api/pkg/db"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type backgroundColorResponse struct {
	Title                 string `json:"title"`
	BackgroundColor       string `json:"background_color"`
	BackgroundInformation any    `json:"background_information"`
	BackgroundBlurHash    string `json:"background_blur_hash"`
}

func TestHumaProjectBackgroundColor(t *testing.T) {
	e, err := setupTestEnv()
	require.NoError(t, err)

	const colorPath = "/api/v2/projects/35/backgrounds/color"

	t.Run("Owner sets a colour, replacing the image", func(t *testing.T) {
		// testuser6 owns project 35, whose background is file 1.
		rec := humaRequest(t, e, http.MethodPut, colorPath, `{"color":"#0C66E4"}`, humaTokenFor(t, &testuser6), "")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())

		var body backgroundColorResponse
		require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &body))
		assert.Equal(t, "Test35 with background", body.Title)
		assert.Equal(t, "0c66e4", body.BackgroundColor)
		assert.Nil(t, body.BackgroundInformation)
		assert.Empty(t, body.BackgroundBlurHash)

		db.AssertExists(t, "projects", map[string]interface{}{"id": 35, "background_color": "0c66e4", "background_file_id": 0}, false)
		db.AssertMissing(t, "files", map[string]interface{}{"id": 1})
	})
	t.Run("Reading the project returns the colour", func(t *testing.T) {
		rec := humaRequest(t, e, http.MethodGet, "/api/v2/projects/35", "", humaTokenFor(t, &testuser6), "")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())
		var body backgroundColorResponse
		require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &body))
		assert.Equal(t, "0c66e4", body.BackgroundColor)
		assert.Nil(t, body.BackgroundInformation)
	})
	t.Run("Only six hex digits are accepted", func(t *testing.T) {
		for _, body := range []string{`{"color":"blue"}`, `{"color":"#fff"}`, `{"color":""}`, `{"color":"0c66e4ff"}`, `{}`} {
			rec := humaRequest(t, e, http.MethodPut, colorPath, body, humaTokenFor(t, &testuser6), "")
			assert.Equal(t, http.StatusUnprocessableEntity, rec.Code, "request %s, body: %s", body, rec.Body.String())
		}
		db.AssertExists(t, "projects", map[string]interface{}{"id": 35, "background_color": "0c66e4"}, false)
	})
	t.Run("Read-only user is forbidden", func(t *testing.T) {
		// testuser15 has read-only access to project 35.
		rec := humaRequest(t, e, http.MethodPut, colorPath, `{"color":"1f845a"}`, humaTokenFor(t, &testuser15), "")
		assert.Equal(t, http.StatusForbidden, rec.Code, "body: %s", rec.Body.String())
	})
	t.Run("No access at all is forbidden", func(t *testing.T) {
		rec := humaRequest(t, e, http.MethodPut, colorPath, `{"color":"1f845a"}`, humaTokenFor(t, &testuser1), "")
		assert.Equal(t, http.StatusForbidden, rec.Code, "body: %s", rec.Body.String())
	})
	t.Run("Unauthenticated", func(t *testing.T) {
		rec := humaRequest(t, e, http.MethodPut, colorPath, `{"color":"1f845a"}`, "", "")
		assert.Equal(t, http.StatusUnauthorized, rec.Code, "body: %s", rec.Body.String())
	})
	t.Run("Removing the background clears the colour", func(t *testing.T) {
		rec := humaRequest(t, e, http.MethodDelete, "/api/v2/projects/35/background", "", humaTokenFor(t, &testuser6), "")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())
		var body backgroundColorResponse
		require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &body))
		assert.Empty(t, body.BackgroundColor)
		db.AssertExists(t, "projects", map[string]interface{}{"id": 35, "background_color": ""}, false)
	})
	t.Run("Uploading an image replaces the colour", func(t *testing.T) {
		// testuser1 owns project 1, which has no background.
		rec := humaRequest(t, e, http.MethodPut, "/api/v2/projects/1/backgrounds/color", `{"color":"1f845a"}`, humaTokenFor(t, &testuser1), "")
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())

		body, contentType := multipartFileBody(t, "background", "bg.png", pngBytes(t))
		rec = uploadBackgroundRequest(t, e, "1", humaTokenFor(t, &testuser1), body, contentType)
		require.Equal(t, http.StatusOK, rec.Code, "body: %s", rec.Body.String())

		var project backgroundColorResponse
		require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &project))
		assert.Empty(t, project.BackgroundColor)
		assert.NotNil(t, project.BackgroundInformation)
		db.AssertExists(t, "projects", map[string]interface{}{"id": 1, "background_color": ""}, false)
	})
}
