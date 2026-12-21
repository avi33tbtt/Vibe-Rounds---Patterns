-- Named local accounts (ND-31): app_user with issuer 'local', plus a salted scrypt hash. No plain passwords.
CREATE TABLE local_password (
  user_id       bigint PRIMARY KEY REFERENCES app_user (id),
  password_hash text NOT NULL CHECK (password_hash LIKE 'scrypt$%')
);
