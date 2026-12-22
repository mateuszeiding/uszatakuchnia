package migrations

import "gorm.io/gorm"

// 0016: the knowledge base (tables knowledge_* and glossary_terms.card_id from AutoMigrate). Here: case-insensitive
// uniqueness, CHECKs, and the first topic with its groups. No cards: they are entered as drafts through the API.
var knowledge = Migration{
	ID: "0016_knowledge",
	Up: func(tx *gorm.DB) error {
		// one statement per Exec, see 0015
		for _, q := range []string{
			`CREATE UNIQUE INDEX IF NOT EXISTS ux_knowledge_topics_name_lower ON knowledge_topics (lower(name))`,
			`CREATE UNIQUE INDEX IF NOT EXISTS ux_knowledge_groups_topic_name_lower ON knowledge_groups (topic_id, lower(name))`,
			`CREATE UNIQUE INDEX IF NOT EXISTS ux_knowledge_card_aliases_lower ON knowledge_card_aliases (card_id, lower(alias))`,
			`ALTER TABLE knowledge_cards DROP CONSTRAINT IF EXISTS ck_knowledge_cards_status`,
			`ALTER TABLE knowledge_cards ADD CONSTRAINT ck_knowledge_cards_status CHECK (status IN ('draft', 'published'))`,
			`ALTER TABLE knowledge_cards DROP CONSTRAINT IF EXISTS ck_knowledge_cards_text`,
			`ALTER TABLE knowledge_cards ADD CONSTRAINT ck_knowledge_cards_text
				CHECK (char_length(name) > 0 AND char_length(slug) > 0 AND char_length(summary) > 0)`,
			`ALTER TABLE knowledge_cards DROP CONSTRAINT IF EXISTS ck_knowledge_cards_image_alt`,
			`ALTER TABLE knowledge_cards ADD CONSTRAINT ck_knowledge_cards_image_alt
				CHECK (image_url IS NULL OR char_length(coalesce(image_alt, '')) > 0)`,
			`INSERT INTO knowledge_topics (name, slug, sort)
				SELECT 'Makarony', 'makarony', 1
				WHERE NOT EXISTS (SELECT 1 FROM knowledge_topics WHERE lower(name) = 'makarony' OR slug = 'makarony')`,
			`INSERT INTO knowledge_groups (topic_id, name, sort)
				SELECT t.id, g.name, g.sort
				FROM knowledge_topics t
				CROSS JOIN (VALUES ('długie', 1), ('wstążki', 2), ('rurki', 3), ('małe kształty', 4), ('płaty', 5), ('nadziewane', 6))
					AS g(name, sort)
				WHERE t.slug = 'makarony'
				AND NOT EXISTS (SELECT 1 FROM knowledge_groups x WHERE x.topic_id = t.id AND lower(x.name) = lower(g.name))`,
		} {
			if err := tx.Exec(q).Error; err != nil {
				return err
			}
		}
		return nil
	},
}
