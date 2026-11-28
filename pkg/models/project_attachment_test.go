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
	"bytes"
	"testing"

	"code.vikunja.io/api/pkg/db"
	"code.vikunja.io/api/pkg/files"
	"code.vikunja.io/api/pkg/user"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// Fixture topology (pkg/db/fixtures/project_attachments.yml): user1 owns
// project 1 and has read access to project 3, which user3 owns.
//   - #1 shared, project 1, by user1
//   - #2 private, project 3, by user3
//   - #3 shared, project 3, by user3

func TestProjectAttachment_ReadAll(t *testing.T) {
	db.LoadAndAssertFixtures(t)
	files.InitTestFileFixtures(t)
	s := db.NewSession()
	defer s.Close()

	ids := func(result any) []int64 {
		attachments, ok := result.([]*ProjectAttachment)
		require.True(t, ok, "unexpected type %T", result)
		out := []int64{}
		for _, a := range attachments {
			out = append(out, a.ID)
			assert.NotNil(t, a.File)
		}
		return out
	}

	result, _, total, err := (&ProjectAttachment{ProjectID: 3}).ReadAll(s, &user.User{ID: 1}, "", 0, 50)
	require.NoError(t, err)
	assert.Equal(t, []int64{3}, ids(result))
	assert.EqualValues(t, 1, total)

	result, _, _, err = (&ProjectAttachment{ProjectID: 3}).ReadAll(s, &user.User{ID: 3}, "", 0, 50)
	require.NoError(t, err)
	assert.ElementsMatch(t, []int64{2, 3}, ids(result))

	_, _, _, err = (&ProjectAttachment{ProjectID: 3}).ReadAll(s, &user.User{ID: 13}, "", 0, 50)
	require.Error(t, err)
	assert.True(t, IsErrGenericForbidden(err))
}

func TestProjectAttachment_CanRead(t *testing.T) {
	t.Run("shared file", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, _, err := (&ProjectAttachment{ID: 3, ProjectID: 3}).CanRead(s, &user.User{ID: 1})
		require.NoError(t, err)
		assert.True(t, can)
	})
	t.Run("private file of another user reads as nonexistent", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		_, _, err := (&ProjectAttachment{ID: 2, ProjectID: 3}).CanRead(s, &user.User{ID: 1})
		require.Error(t, err)
		assert.True(t, IsErrProjectAttachmentDoesNotExist(err))

		can, _, err := (&ProjectAttachment{ID: 2, ProjectID: 3}).CanRead(s, &user.User{ID: 3})
		require.NoError(t, err)
		assert.True(t, can)
	})
	t.Run("file of another project", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		_, _, err := (&ProjectAttachment{ID: 1, ProjectID: 3}).CanRead(s, &user.User{ID: 1})
		require.Error(t, err)
		assert.True(t, IsErrProjectAttachmentDoesNotExist(err))
	})
	t.Run("no project access", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, _, err := (&ProjectAttachment{ID: 1, ProjectID: 1}).CanRead(s, &user.User{ID: 13})
		require.NoError(t, err)
		assert.False(t, can)
	})
}

func TestProjectAttachment_CanDelete(t *testing.T) {
	t.Run("shared file needs write access", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, err := (&ProjectAttachment{ID: 3, ProjectID: 3}).CanDelete(s, &user.User{ID: 1})
		require.NoError(t, err)
		assert.False(t, can)

		can, err = (&ProjectAttachment{ID: 3, ProjectID: 3}).CanDelete(s, &user.User{ID: 3})
		require.NoError(t, err)
		assert.True(t, can)
	})
	t.Run("private file of another user", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		_, err := (&ProjectAttachment{ID: 2, ProjectID: 3}).CanDelete(s, &user.User{ID: 1})
		require.Error(t, err)
		assert.True(t, IsErrProjectAttachmentDoesNotExist(err))
	})
}

func TestUploadProjectAttachments(t *testing.T) {
	upload := func() []*AttachmentToUpload {
		content := []byte("project file")
		return []*AttachmentToUpload{{Reader: bytes.NewReader(content), Filename: "a.txt", Size: uint64(len(content))}}
	}

	t.Run("private upload with read access", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		files.InitTestFileFixtures(t)
		s := db.NewSession()
		defer s.Close()

		success, failures, err := UploadProjectAttachments(s, &user.User{ID: 1}, 3, true, upload())
		require.NoError(t, err)
		require.Empty(t, failures)
		require.Len(t, success, 1)
		require.NoError(t, s.Commit())
		db.AssertExists(t, "project_attachments", map[string]any{
			"id":            success[0].ID,
			"project_id":    3,
			"is_private":    true,
			"created_by_id": 1,
		}, false)
	})
	t.Run("shared upload with read access is forbidden", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		files.InitTestFileFixtures(t)
		s := db.NewSession()
		defer s.Close()

		_, _, err := UploadProjectAttachments(s, &user.User{ID: 1}, 3, false, upload())
		require.Error(t, err)
		assert.True(t, IsErrGenericForbidden(err))
	})
}

func TestProjectItems_DeletedWithProject(t *testing.T) {
	db.LoadAndAssertFixtures(t)
	files.InitTestFileFixtures(t)
	s := db.NewSession()
	defer s.Close()

	p, err := GetProjectSimpleByID(s, 3)
	require.NoError(t, err)
	require.NoError(t, hardDeleteProject(s, p, nil))
	require.NoError(t, s.Commit())

	db.AssertMissing(t, "project_notes", map[string]any{"project_id": 3})
	db.AssertMissing(t, "project_attachments", map[string]any{"project_id": 3})
	db.AssertExists(t, "project_notes", map[string]any{"project_id": 1}, false)
}

func TestDeleteUserPrivateProjectItems(t *testing.T) {
	db.LoadAndAssertFixtures(t)
	files.InitTestFileFixtures(t)
	s := db.NewSession()
	defer s.Close()

	require.NoError(t, deleteUserPrivateProjectItems(s, 3))
	require.NoError(t, s.Commit())

	db.AssertMissing(t, "project_notes", map[string]any{"id": 4})
	db.AssertMissing(t, "project_attachments", map[string]any{"id": 2})
	db.AssertExists(t, "project_notes", map[string]any{"id": 3}, false)
	db.AssertExists(t, "project_attachments", map[string]any{"id": 3}, false)
}
