add_executable({{ns}}_cli src/main.cpp)
target_link_libraries({{ns}}_cli PRIVATE {{ns}}_core {{ns}}_options)
{{ns}}_analyse({{ns}}_cli)
