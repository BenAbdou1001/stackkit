# Definition of done for C++

On top of the general [definition of done](../general/definition-of-done.md):

1. CI passes on every target system, warnings as errors, with address and undefined-behaviour sanitizers.
2. Libraries use only what `cmake/ModuleDependencies.cmake` allows.
3. Anything new that reads a file or a network message has a size limit and a fuzz target.
4. A failure shows a clear message and leaves nothing half written.
5. A measured claim (speed, size) comes with its numbers and the machine.
6. Documents are updated when behaviour or a decision changed.
