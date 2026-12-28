#include <catch2/catch_test_macros.hpp>

#include <{{ns}}/core/core.hpp>

TEST_CASE("version is set") {
    REQUIRE_FALSE({{ns}}::core::version().empty());
}
