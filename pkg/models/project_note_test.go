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
	"testing"

	"code.vikunja.io/api/pkg/db"
	"code.vikunja.io/api/pkg/user"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// Fixture topology (pkg/db/fixtures/project_notes.yml): user1 owns project 1
// and has read access to project 3, which user3 owns.
//   - #1 shared, #2 private: user1 in project 1
//   - #3 shared, #4 private: user3 in project 3
//   - #5 private: user1 in the read-only project 3

func noteIDs(t *testing.T, result any) []int64 {
	t.Helper()
	notes, ok := result.([]*ProjectNote)
	require.True(t, ok, "unexpected type %T", result)
	ids := make([]int64, 0, len(notes))
	for _, n := range notes {
		ids = append(ids, n.ID)
	}
	return ids
}

func TestProjectNote_ReadAll(t *testing.T) {
	u1 := &user.User{ID: 1}
	u3 := &user.User{ID: 3}

	t.Run("own private notes and shared notes", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		result, _, total, err := (&ProjectNote{ProjectID: 3}).ReadAll(s, u1, "", 0, 50)
		require.NoError(t, err)
		assert.ElementsMatch(t, []int64{3, 5}, noteIDs(t, result))
		assert.EqualValues(t, 2, total)

		result, _, _, err = (&ProjectNote{ProjectID: 3}).ReadAll(s, u3, "", 0, 50)
		require.NoError(t, err)
		assert.ElementsMatch(t, []int64{3, 4}, noteIDs(t, result))
	})
	t.Run("search by title", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		result, _, _, err := (&ProjectNote{ProjectID: 1}).ReadAll(s, u1, "private", 0, 50)
		require.NoError(t, err)
		assert.Equal(t, []int64{2}, noteIDs(t, result))
	})
	t.Run("link share sees only shared notes", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		result, _, _, err := (&ProjectNote{ProjectID: 1}).ReadAll(s, &LinkSharing{ID: 1, ProjectID: 1, Permission: PermissionRead, SharedByID: 1}, "", 0, 50)
		require.NoError(t, err)
		assert.Equal(t, []int64{1}, noteIDs(t, result))
	})
	t.Run("no project access", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		_, _, _, err := (&ProjectNote{ProjectID: 3}).ReadAll(s, &user.User{ID: 13}, "", 0, 50)
		require.Error(t, err)
		assert.True(t, IsErrGenericForbidden(err))
	})
}

func TestProjectNote_CanRead(t *testing.T) {
	u1 := &user.User{ID: 1}

	t.Run("shared note of another user", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		n := &ProjectNote{ID: 3, ProjectID: 3}
		can, maxPermission, err := n.CanRead(s, u1)
		require.NoError(t, err)
		assert.True(t, can)
		assert.Equal(t, int(PermissionRead), maxPermission)
		assert.Equal(t, "Shared note of user 3", n.Title)
	})
	t.Run("own private note", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, _, err := (&ProjectNote{ID: 2, ProjectID: 1}).CanRead(s, u1)
		require.NoError(t, err)
		assert.True(t, can)
	})
	t.Run("private note of another user reads as nonexistent", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		_, _, err := (&ProjectNote{ID: 4, ProjectID: 3}).CanRead(s, u1)
		require.Error(t, err)
		assert.True(t, IsErrProjectNoteDoesNotExist(err))
	})
	t.Run("note of another project", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		_, _, err := (&ProjectNote{ID: 3, ProjectID: 1}).CanRead(s, u1)
		require.Error(t, err)
		assert.True(t, IsErrProjectNoteDoesNotExist(err))
	})
	t.Run("no project access", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, _, err := (&ProjectNote{ID: 1, ProjectID: 1}).CanRead(s, &user.User{ID: 13})
		require.NoError(t, err)
		assert.False(t, can)
	})
}

func TestProjectNote_CanCreate(t *testing.T) {
	u1 := &user.User{ID: 1}

	t.Run("shared note needs write access", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, err := (&ProjectNote{ProjectID: 1}).CanCreate(s, u1)
		require.NoError(t, err)
		assert.True(t, can)

		can, err = (&ProjectNote{ProjectID: 3}).CanCreate(s, u1)
		require.NoError(t, err)
		assert.False(t, can, "user1 only has read access to project 3")
	})
	t.Run("private note needs only read access", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, err := (&ProjectNote{ProjectID: 3, IsPrivate: true}).CanCreate(s, u1)
		require.NoError(t, err)
		assert.True(t, can)
	})
	t.Run("no project access", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, err := (&ProjectNote{ProjectID: 1, IsPrivate: true}).CanCreate(s, &user.User{ID: 13})
		require.NoError(t, err)
		assert.False(t, can)
	})
	t.Run("link share cannot create private notes", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, err := (&ProjectNote{ProjectID: 2, IsPrivate: true}).CanCreate(s, &LinkSharing{ID: 2, ProjectID: 2, Permission: PermissionWrite, SharedByID: 1})
		require.NoError(t, err)
		assert.False(t, can)
	})
}

func TestProjectNote_CanUpdateAndDelete(t *testing.T) {
	u1 := &user.User{ID: 1}

	t.Run("own private note in a read-only project", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, err := (&ProjectNote{ID: 5, ProjectID: 3}).CanUpdate(s, u1)
		require.NoError(t, err)
		assert.True(t, can)
		can, err = (&ProjectNote{ID: 5, ProjectID: 3}).CanDelete(s, u1)
		require.NoError(t, err)
		assert.True(t, can)
	})
	t.Run("shared note in a read-only project", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, err := (&ProjectNote{ID: 3, ProjectID: 3}).CanUpdate(s, u1)
		require.NoError(t, err)
		assert.False(t, can)
		can, err = (&ProjectNote{ID: 3, ProjectID: 3}).CanDelete(s, u1)
		require.NoError(t, err)
		assert.False(t, can)
	})
	t.Run("shared note of another user with write access", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		can, err := (&ProjectNote{ID: 3, ProjectID: 3}).CanUpdate(s, &user.User{ID: 3})
		require.NoError(t, err)
		assert.True(t, can)
	})
	t.Run("private note of another user", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		_, err := (&ProjectNote{ID: 2, ProjectID: 1}).CanUpdate(s, &user.User{ID: 3})
		require.Error(t, err)
		assert.True(t, IsErrProjectNoteDoesNotExist(err))
		_, err = (&ProjectNote{ID: 4, ProjectID: 3}).CanDelete(s, u1)
		require.Error(t, err)
		assert.True(t, IsErrProjectNoteDoesNotExist(err))
	})
}

func TestProjectNote_Create(t *testing.T) {
	db.LoadAndAssertFixtures(t)
	s := db.NewSession()
	defer s.Close()

	n := &ProjectNote{ProjectID: 1, Title: "New", Content: "<p>hi</p>", IsPrivate: true, Color: "green"}
	require.NoError(t, n.Create(s, &user.User{ID: 1}))
	require.NoError(t, s.Commit())
	assert.NotZero(t, n.ID)
	assert.Equal(t, int64(1), n.CreatedBy.ID)
	db.AssertExists(t, "project_notes", map[string]any{
		"id":            n.ID,
		"project_id":    1,
		"title":         "New",
		"is_private":    true,
		"created_by_id": 1,
		"color":         "green",
	}, false)
}

func TestProjectNote_CreateWithInvalidColor(t *testing.T) {
	db.LoadAndAssertFixtures(t)
	s := db.NewSession()
	defer s.Close()

	n := &ProjectNote{ProjectID: 1, Title: "New", Color: "red"}
	err := n.Create(s, &user.User{ID: 1})
	require.Error(t, err)
	assert.True(t, IsErrInvalidProjectNoteColor(err))
}

func TestProjectNote_Update(t *testing.T) {
	t.Run("creator can change visibility", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		n := &ProjectNote{ID: 2, ProjectID: 1, Title: "Now shared", IsPrivate: false}
		require.NoError(t, n.Update(s, &user.User{ID: 1}))
		require.NoError(t, s.Commit())
		db.AssertExists(t, "project_notes", map[string]any{"id": 2, "title": "Now shared", "is_private": false}, false)
	})
	t.Run("others keep the stored visibility", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		n := &ProjectNote{ID: 3, ProjectID: 3, Title: "Edited", IsPrivate: true}
		require.NoError(t, n.Update(s, &user.User{ID: 1}))
		require.NoError(t, s.Commit())
		assert.False(t, n.IsPrivate)
		db.AssertExists(t, "project_notes", map[string]any{"id": 3, "title": "Edited", "is_private": false}, false)
	})
	t.Run("changes the colour", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		n := &ProjectNote{ID: 1, ProjectID: 1, Title: "Shared note", Color: "pink"}
		require.NoError(t, n.Update(s, &user.User{ID: 1}))
		require.NoError(t, s.Commit())
		db.AssertExists(t, "project_notes", map[string]any{"id": 1, "color": "pink"}, false)
	})
	t.Run("rejects a colour outside the palette", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		n := &ProjectNote{ID: 1, ProjectID: 1, Title: "Shared note", Color: "#ff0000"}
		err := n.Update(s, &user.User{ID: 1})
		require.Error(t, err)
		assert.True(t, IsErrInvalidProjectNoteColor(err))
	})
	t.Run("creator with read access cannot share a private note", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		n := &ProjectNote{ID: 5, ProjectID: 3, Title: "Try to share", IsPrivate: false}
		err := n.Update(s, &user.User{ID: 1})
		require.Error(t, err)
		assert.True(t, IsErrGenericForbidden(err))
	})
}

func TestProjectNote_Delete(t *testing.T) {
	db.LoadAndAssertFixtures(t)
	s := db.NewSession()
	defer s.Close()

	n := &ProjectNote{ID: 1, ProjectID: 1}
	require.NoError(t, n.Delete(s, &user.User{ID: 1}))
	require.NoError(t, s.Commit())
	db.AssertMissing(t, "project_notes", map[string]any{"id": 1})
}
