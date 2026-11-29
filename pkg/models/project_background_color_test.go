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
	"code.vikunja.io/api/pkg/files"
	"code.vikunja.io/api/pkg/user"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNormalizeBackgroundColor(t *testing.T) {
	for _, tc := range []struct {
		in    string
		want  string
		valid bool
	}{
		{"0c66e4", "0c66e4", true},
		{"#0C66E4", "0c66e4", true},
		{" #0c66e4 ", "0c66e4", true},
		{"", "", false},
		{"#fff", "fff", false},
		{"0c66e4ff", "0c66e4ff", false},
		{"blue00", "blue00", false},
		{"url(x", "url(x", false},
	} {
		got, valid := NormalizeBackgroundColor(tc.in)
		assert.Equal(t, tc.valid, valid, tc.in)
		if tc.valid {
			assert.Equal(t, tc.want, got, tc.in)
		}
	}
}

func TestProject_SetBackgroundColor(t *testing.T) {
	t.Run("replaces a background image", func(t *testing.T) {
		files.InitTestFileFixtures(t)
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		// Project 35 has background file 1.
		p, err := GetProjectSimpleByID(s, 35)
		require.NoError(t, err)
		require.NoError(t, p.SetBackgroundColor(s, "#1F845A"))
		require.NoError(t, s.Commit())

		assert.Equal(t, "1f845a", p.BackgroundColor)
		assert.Zero(t, p.BackgroundFileID)
		assert.Nil(t, p.BackgroundInformation)
		db.AssertExists(t, "projects", map[string]interface{}{"id": 35, "background_color": "1f845a", "background_file_id": 0}, false)
		db.AssertMissing(t, "files", map[string]interface{}{"id": 1})
	})

	t.Run("rejects anything but six hex digits", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		p, err := GetProjectSimpleByID(s, 1)
		require.NoError(t, err)
		err = p.SetBackgroundColor(s, "red")
		require.Error(t, err)
		assert.True(t, IsErrInvalidData(err))
	})

	t.Run("removing the background clears the colour", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		p, err := GetProjectSimpleByID(s, 1)
		require.NoError(t, err)
		require.NoError(t, p.SetBackgroundColor(s, "0c66e4"))
		require.NoError(t, p.RemoveBackground(s))
		require.NoError(t, s.Commit())

		assert.Empty(t, p.BackgroundColor)
		db.AssertExists(t, "projects", map[string]interface{}{"id": 1, "background_color": ""}, false)
	})

	t.Run("an image replaces the colour", func(t *testing.T) {
		files.InitTestFileFixtures(t)
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		p, err := GetProjectSimpleByID(s, 1)
		require.NoError(t, err)
		require.NoError(t, p.SetBackgroundColor(s, "0c66e4"))
		require.NoError(t, SetProjectBackground(s, p.ID, &files.File{ID: 1}, "hash"))
		require.NoError(t, s.Commit())

		db.AssertExists(t, "projects", map[string]interface{}{"id": 1, "background_color": "", "background_file_id": 1}, false)
	})

	t.Run("is ignored when creating a project", func(t *testing.T) {
		db.LoadAndAssertFixtures(t)
		s := db.NewSession()
		defer s.Close()

		p := &Project{Title: "New", BackgroundColor: "0c66e4"}
		require.NoError(t, p.Create(s, &user.User{ID: 1}))
		require.NoError(t, s.Commit())

		assert.Empty(t, p.BackgroundColor)
		db.AssertExists(t, "projects", map[string]interface{}{"id": p.ID, "background_color": ""}, false)
	})
}
