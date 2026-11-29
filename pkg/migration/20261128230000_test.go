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

	"code.vikunja.io/api/pkg/db"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"src.techknowlogick.com/xormigrate"
	"xorm.io/xorm"
)

// A slice of the projects table as earlier migrations left it, indexes included.
type projectBefore20261128230000 struct {
	ID                 int64  `xorm:"bigint autoincr not null unique pk"`
	Title              string `xorm:"varchar(250) not null"`
	OwnerID            int64  `xorm:"bigint INDEX not null"`
	BackgroundFileID   int64  `xorm:"null index"`
	BackgroundBlurHash string `xorm:"varchar(50) null"`
}

func (projectBefore20261128230000) TableName() string { return "projects" }

type projectAfter20261128230000 struct {
	ID               int64  `xorm:"bigint autoincr not null unique pk"`
	Title            string `xorm:"varchar(250) not null"`
	BackgroundFileID int64  `xorm:"null index"`
	BackgroundColor  string `xorm:"varchar(6) null"`
}

func (projectAfter20261128230000) TableName() string { return "projects" }

func TestAddProjectBackgroundColor20261128230000(t *testing.T) {
	x, err := db.CreateTestEngine()
	require.NoError(t, err)

	t.Cleanup(func() {
		require.NoError(t, x.DropTables(projectBefore20261128230000{}))
	})
	require.NoError(t, x.DropTables(projectBefore20261128230000{}))
	require.NoError(t, x.Sync(projectBefore20261128230000{})) //nolint:forbidigo // fresh table for the test
	_, err = x.Insert(&projectBefore20261128230000{ID: 1, Title: "With image", OwnerID: 1, BackgroundFileID: 3, BackgroundBlurHash: "hash"})
	require.NoError(t, err)

	indexesBefore := projectIndexes20261128230000(t, x)
	require.NotEmpty(t, indexesBefore)

	idx := slices.IndexFunc(migrations, func(m *xormigrate.Migration) bool { return m.ID == "20261128230000" })
	require.NotEqual(t, -1, idx)
	require.NoError(t, migrations[idx].Migrate(x))

	assert.ElementsMatch(t, indexesBefore, projectIndexes20261128230000(t, x))

	projects := []*projectAfter20261128230000{}
	require.NoError(t, x.Find(&projects))
	require.Len(t, projects, 1)
	assert.Equal(t, "With image", projects[0].Title)
	assert.Equal(t, int64(3), projects[0].BackgroundFileID)
	assert.Empty(t, projects[0].BackgroundColor)
}

func projectIndexes20261128230000(t *testing.T, x *xorm.Engine) []string {
	t.Helper()
	tables, err := x.DBMetas()
	require.NoError(t, err)
	names := []string{}
	for _, table := range tables {
		if table.Name != "projects" {
			continue
		}
		for name := range table.Indexes {
			names = append(names, name)
		}
	}
	return names
}
