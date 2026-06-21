-- Sample skill catalog so the platform isn't empty on first run.
INSERT INTO skills (name, category) VALUES
  ('Photoshop',        'Design'),
  ('Adobe Illustrator','Design'),
  ('Video Editing',    'Design'),
  ('UI/UX Design',     'Design'),
  ('JavaScript',       'Programming'),
  ('Java',             'Programming'),
  ('Python',           'Programming'),
  ('Web Development',  'Programming'),
  ('Mathematics',      'Academics'),
  ('Physics',          'Academics'),
  ('English Writing',  'Languages'),
  ('Spanish',          'Languages'),
  ('French',           'Languages'),
  ('Public Speaking',  'Soft Skills'),
  ('Guitar',           'Music'),
  ('Piano',            'Music')
ON CONFLICT (name) DO NOTHING;
