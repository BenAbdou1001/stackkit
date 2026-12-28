cmake_minimum_required(VERSION 3.28)
project({{ns}} LANGUAGES CXX)

option({{NS}}_WERROR "Treat warnings as errors" OFF)
option({{NS}}_SANITIZE "Address and undefined-behaviour sanitizers" OFF)
option({{NS}}_CLANG_TIDY "Run clang-tidy on our targets" OFF)

list(APPEND CMAKE_MODULE_PATH "${CMAKE_CURRENT_SOURCE_DIR}/cmake")
add_library({{ns}}_options INTERFACE)
target_compile_features({{ns}}_options INTERFACE cxx_std_20)
include(CompilerWarnings)
include(Sanitizers)
include(StaticAnalysis)

add_subdirectory(libs/core)
add_subdirectory(apps/cli)

include(CTest)
if(BUILD_TESTING)
    find_package(Catch2 3 CONFIG REQUIRED)
    include(Catch)
    add_subdirectory(libs/core/tests)
endif()

include(ModuleDependencies)
