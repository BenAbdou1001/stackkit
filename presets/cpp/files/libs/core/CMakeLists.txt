add_library({{ns}}_core STATIC src/core.cpp)
target_include_directories({{ns}}_core PUBLIC include)
target_link_libraries({{ns}}_core PRIVATE {{ns}}_options)
{{ns}}_analyse({{ns}}_core)
