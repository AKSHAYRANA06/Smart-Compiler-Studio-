%{
// Educational Bison grammar source (reference).
// This repo's default build uses src/parser/parser.cpp for portability.
%}

%token IDENTIFIER NUMBER STRINGLIT CHARLIT
%token IF ELSE WHILE FOR RETURN
%token INT FLOAT DOUBLE CHAR VOID BOOL

%%
program:
  /* empty */
  | program external
  ;

external:
  function
  | statement
  ;

function:
  type IDENTIFIER '(' ')' compound
  ;

type:
  INT | FLOAT | DOUBLE | CHAR | VOID | BOOL
  ;

compound:
  '{' '}'
  | '{' statement_list '}'
  ;

statement_list:
  statement
  | statement_list statement
  ;

statement:
  IF '(' expr ')' statement
  | IF '(' expr ')' statement ELSE statement
  | WHILE '(' expr ')' statement
  | FOR '(' expr ';' expr ';' expr ')' statement
  | RETURN expr ';'
  | expr ';'
  | compound
  ;

expr:
  IDENTIFIER
  | NUMBER
  | STRINGLIT
  | '(' expr ')'
  | expr '+' expr
  | expr '-' expr
  | expr '*' expr
  | expr '/' expr
  | expr '<' expr
  | expr '>' expr
  | expr '=' expr
  ;
%%

