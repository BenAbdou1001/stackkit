# Which of our libraries each target may use. Configure fails on any other.
function({{ns}}_allow target)
    get_target_property(deps ${target} LINK_LIBRARIES)
    foreach(dep IN LISTS deps)
        if(dep MATCHES "^{{ns}}_" AND NOT dep STREQUAL "{{ns}}_options" AND NOT dep IN_LIST ARGN)
            message(FATAL_ERROR "${target} must not use ${dep} (cmake/ModuleDependencies.cmake)")
        endif()
    endforeach()
endfunction()

{{ns}}_allow({{ns}}_core)
{{ns}}_allow({{ns}}_cli {{ns}}_core)
