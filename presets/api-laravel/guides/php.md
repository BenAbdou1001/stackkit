# PHP

- `declare(strict_types=1);` in every file; typed parameters, returns and properties.
- Larastan level 6 and Pint pass. No `@phpstan-ignore-line`: fix the type, or ignore one identifier with a reason (**checked**).
- `final` classes unless designed for extension; `private readonly` constructor injection.
- Array shapes are documented (`@return array<string, mixed>`); past a few keys use a `Data` object.
- Backed enums instead of string constants; `match` instead of chains of `if`.
- Early return over nesting. No `else` after a `return` or `throw`.
- Inject dependencies in domain code where a facade would hide them.
- Comments explain why. A `TODO` names its issue.
