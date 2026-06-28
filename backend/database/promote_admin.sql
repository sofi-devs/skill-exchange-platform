-- Promote an existing user to the 'admin' role.
-- Usage: psql -U <user> -d skillswap -v email="'someone@university.edu'" -f database/promote_admin.sql
UPDATE users SET role = 'admin' WHERE email = :email;
