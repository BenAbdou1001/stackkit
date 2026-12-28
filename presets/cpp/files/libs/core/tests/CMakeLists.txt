add_executable({{ns}}_core_tests core_test.cpp)
target_link_libraries({{ns}}_core_tests PRIVATE {{ns}}_core {{ns}}_options Catch2::Catch2WithMain)
catch_discover_tests({{ns}}_core_tests)
