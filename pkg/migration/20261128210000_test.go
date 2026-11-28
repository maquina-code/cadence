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

package migration

import (
	"slices"
	"testing"
	"time"

	"code.vikunja.io/api/pkg/db"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"src.techknowlogick.com/xormigrate"
	"xorm.io/xorm"
)

// The table as the previous migration left it, read back with the new column.
type projectNote20261128210000 struct {
	ID          int64     `xorm:"bigint autoincr not null unique pk"`
	ProjectID   int64     `xorm:"bigint not null index"`
	Title       string    `xorm:"varchar(250) not null"`
	Content     string    `xorm:"text null"`
	IsPrivate   bool      `xorm:"not null default false"`
	CreatedByID int64     `xorm:"bigint not null index"`
	Created     time.Time `xorm:"created not null"`
	Updated     time.Time `xorm:"updated not null"`
	Color       string    `xorm:"varchar(20) not null default ''"`
}

func (projectNote20261128210000) TableName() string { return "project_notes" }

func TestAddProjectNoteColor20261128210000(t *testing.T) {
	x, err := db.CreateTestEngine()
	require.NoError(t, err)

	t.Cleanup(func() {
		require.NoError(t, x.DropTables(projectNotes20261128110000{}))
	})
	require.NoError(t, x.DropTables(projectNotes20261128110000{}))
	require.NoError(t, x.Sync(projectNotes20261128110000{})) //nolint:forbidigo // fresh table for the test
	_, err = x.Insert(&projectNotes20261128110000{ID: 1, ProjectID: 1, Title: "Existing", CreatedByID: 1})
	require.NoError(t, err)

	indexesBefore := projectNoteIndexes(t, x)
	require.NotEmpty(t, indexesBefore)

	idx := slices.IndexFunc(migrations, func(m *xormigrate.Migration) bool { return m.ID == "20261128210000" })
	require.NotEqual(t, -1, idx)
	require.NoError(t, migrations[idx].Migrate(x))

	assert.ElementsMatch(t, indexesBefore, projectNoteIndexes(t, x))

	notes := []*projectNote20261128210000{}
	require.NoError(t, x.Find(&notes))
	require.Len(t, notes, 1)
	assert.Equal(t, "Existing", notes[0].Title)
	assert.Empty(t, notes[0].Color)
}

func projectNoteIndexes(t *testing.T, x *xorm.Engine) []string {
	t.Helper()
	tables, err := x.DBMetas()
	require.NoError(t, err)
	names := []string{}
	for _, table := range tables {
		if table.Name != "project_notes" {
			continue
		}
		for name := range table.Indexes {
			names = append(names, name)
		}
	}
	return names
}
