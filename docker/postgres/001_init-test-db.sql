-- make sure that the user, password, and database name match the values in the .env file
create role wedding_test 
    login 
    password 'password_test' 
    nosuperuser nocreatedb nocreaterole;
create database wedding_integration_test owner wedding_test;