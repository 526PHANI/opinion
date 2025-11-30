-- Quick fix: Update bot accounts to have usernames
UPDATE "User" 
SET username = 'bot1' 
WHERE email = 'bot1@example.com';

UPDATE "User" 
SET username = 'bot2' 
WHERE email = 'bot2@example.com';

UPDATE "User" 
SET username = 'bot3' 
WHERE email = 'bot3@example.com';

-- Verify the update
SELECT id, email, username, name FROM "User" WHERE email LIKE 'bot%';
