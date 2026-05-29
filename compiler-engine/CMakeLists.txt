cmake_minimum_required(VERSION 3.20)
project(smart_compiler_engine LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_executable(smart_compiler_engine
  src/main.cpp
  src/utils/json.cpp
  src/utils/strings.cpp
  src/utils/fs.cpp
  src/lexer/tokenizer.cpp
  src/parser/parser.cpp
  src/ast/ast.cpp
  src/ngram/levenshtein.cpp
  src/ngram/model.cpp
  src/ngram/autocorrect.cpp
)

target_include_directories(smart_compiler_engine PRIVATE src)

