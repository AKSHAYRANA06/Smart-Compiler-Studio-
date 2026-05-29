%option noyywrap
%option nounput noinput

%{
// Educational Flex lexer source (reference).
// This repo's default build uses src/lexer/tokenizer.cpp for portability.
%}

%%
[ \t\r\n]+         ;
"//".*             ;
"/*"([^*]|[\r\n]|"*"[^/])*"*/" ;

"#".*              { /* preprocessor */ }

"if"|"else"|"while"|"for"|"return"|"int"|"float"|"double"|"char"|"void"|"bool"  { /* keyword */ }

[a-zA-Z_][a-zA-Z0-9_]*   { /* identifier */ }
[0-9]+(\.[0-9]+)?        { /* number */ }

"\""([^\\\n]|\\.)*"\""   { /* string */ }
"\'"([^\\\n]|\\.)*"\'"   { /* char */ }

"=="|"!="|"<="|">="|"++"|"--"|"&&"|"||"|"<<"|">>"|"::" { /* operator */ }
[+\-*/%=&|!<>:;,\(\)\{\}\[\]] { /* operator/punct */ }

. { /* unknown */ }
%%

