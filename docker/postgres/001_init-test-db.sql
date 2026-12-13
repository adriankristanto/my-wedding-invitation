create role wedding_test 
    login 
    password 'password_test' 
    nosuperuser nocreatedb nocreaterole;
create database wedding_integration_test owner wedding_test;