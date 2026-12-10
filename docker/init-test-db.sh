#!/bin/sh
# Creates the test database alongside the development one.
# Docker runs this once, on the container's first boot.
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
	CREATE DATABASE ticketing_test;
	GRANT ALL PRIVILEGES ON DATABASE ticketing_test TO $POSTGRES_USER;
EOSQL
