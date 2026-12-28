if(MSVC)
    target_compile_options({{ns}}_options INTERFACE /W4 /permissive-
        $<$<BOOL:${{{NS}}_WERROR}>:/WX>)
else()
    target_compile_options({{ns}}_options INTERFACE -Wall -Wextra -Wpedantic -Wshadow -Wconversion
        $<$<BOOL:${{{NS}}_WERROR}>:-Werror>)
endif()
