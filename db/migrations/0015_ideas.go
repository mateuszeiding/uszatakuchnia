package migrations

import (
	"fmt"

	"gorm.io/gorm"
)

// 0015: the owner's ideas list (table ideas from AutoMigrate). Here: deleting a recipe clears the idea's link instead
// of blocking the delete (ON DELETE SET NULL, like 0004), and CHECKs for the status and the title length, so a write
// outside the API can't leave an idea the list doesn't know how to show.
var ideas = Migration{
	ID: "0015_ideas",
	Up: func(tx *gorm.DB) error {
		if !tx.Migrator().HasColumn("ideas", "recipe_id") {
			return fmt.Errorf("column ideas.recipe_id missing after AutoMigrate")
		}
		var fks []struct {
			Name string
			Rule string
		}
		if err := tx.Raw(`
			SELECT rc.constraint_name AS name, rc.delete_rule AS rule
			FROM information_schema.referential_constraints rc
			JOIN information_schema.key_column_usage k
			  ON k.constraint_name = rc.constraint_name AND k.constraint_schema = rc.constraint_schema
			WHERE k.table_name = 'ideas' AND k.column_name = 'recipe_id'`).
			Scan(&fks).Error; err != nil {
			return err
		}
		setNull := false
		for _, fk := range fks {
			setNull = setNull || fk.Rule == "SET NULL"
		}
		if !setNull {
			for _, fk := range fks {
				if err := tx.Exec(fmt.Sprintf(`ALTER TABLE ideas DROP CONSTRAINT %q`, fk.Name)).Error; err != nil {
					return err
				}
			}
			if err := tx.Exec(`ALTER TABLE ideas
				ADD CONSTRAINT fk_ideas_recipe FOREIGN KEY (recipe_id)
				REFERENCES recipes(id) ON UPDATE CASCADE ON DELETE SET NULL`).Error; err != nil {
				return err
			}
		}
		// one statement per Exec: the pgx exec mode sends each as a single extended-protocol query
		for _, q := range []string{
			`ALTER TABLE ideas DROP CONSTRAINT IF EXISTS ck_ideas_status`,
			`ALTER TABLE ideas ADD CONSTRAINT ck_ideas_status CHECK (status IN ('todo', 'done'))`,
			`ALTER TABLE ideas DROP CONSTRAINT IF EXISTS ck_ideas_title`,
			`ALTER TABLE ideas ADD CONSTRAINT ck_ideas_title CHECK (char_length(title) BETWEEN 1 AND 120)`,
		} {
			if err := tx.Exec(q).Error; err != nil {
				return err
			}
		}
		return nil
	},
}
