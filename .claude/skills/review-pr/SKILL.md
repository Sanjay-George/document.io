---
name: review-pr
description: Review a GitHub pull request, or the currently checked-out branch, for maintainability and code quality (naming, comments, conventions, duplication, test value), and report numbered findings in chat. Works in any repository and stack.
argument-hint: "[pr-number] [since-commit]"
disable-model-invocation: true
---

# Review PR

Arguments: `$ARGUMENTS`

Pick the mode from the arguments:

- **A PR number**: review that pull request.
- **A PR number and a commit**: review only what the pull request changed since that commit.
- **Empty**: review the checked-out branch, including uncommitted and untracked files.
- **Anything else**: do not guess. Reply only with:

```
Usage:
  /review-pr                        Review the checked-out branch, including uncommitted changes
  /review-pr <pr-number>            Review a pull request, e.g. /review-pr 1118
  /review-pr <pr-number> <commit>   Review a pull request's changes since a commit
```

Review and report only. Change no code, never post to GitHub, never switch branches.

## Review

### 1. Get the diff

**PR mode**

1. `gh pr view <n> --json title,body,state,baseRefName,baseRefOid,headRefName,changedFiles,files,commits`
2. `git fetch -q origin && git fetch -q origin +refs/pull/<n>/head:refs/remotes/origin/pr/<n>`. This also works for forks and deleted head branches.
3. Diff against the PR's real base, which can be another feature branch:
   - Open PR: `git diff origin/<baseRefName>...origin/pr/<n>`
   - Merged or closed PR: `git diff <baseRefOid>...origin/pr/<n>`. The base branch may already contain a merged PR, which makes the diff above empty.
4. Compare the number of files with `changedFiles`. If they differ, find out why before reviewing.
5. Given a commit, narrow the review to what changed since:
   - Check that the PR still contains it: `git merge-base --is-ancestor <commit> origin/pr/<n>`. If not (e.g. after a rebase), review the whole PR and say so.
   - `git diff <commit> origin/pr/<n> -- <files from step 3>`. The file list keeps out changes merged in from the base.
   - If that is empty, say there is nothing new to review and stop.

The working tree is not the PR. Read files with `git show origin/pr/<n>:<path>` and search with `git grep <pattern> origin/pr/<n>`.

**Branch mode**

1. Find the base: the base of the branch's open PR (`gh pr view --json state,baseRefName`), otherwise the default branch (`git symbolic-ref --short refs/remotes/origin/HEAD`). Run `git fetch -q origin`.
2. Diff the working tree, so commits and uncommitted changes are both included: `git diff $(git merge-base origin/<base> HEAD)`
3. Add untracked files: `git ls-files --others --exclude-standard`. Read each relevant one as new code.
4. If there is nothing to review, say so and stop.

Read files and search directly in the working tree.

In both modes, skip the bodies of lockfiles and generated files, but check that lockfiles match the dependency manifest changes.

### 2. Discover the rules

Find the repo's own rules; do not assume file names or locations. Look for:

- Instruction files for people and agents, at the root, in hidden folders and in the folders of the changed files (e.g. `CONTRIBUTING.md`, `CLAUDE.md`, `AGENTS.md`, `.cursor/rules`, `.github/copilot-instructions.md`).
- Convention, architecture, style and testing docs, and every doc these files link.
- Enforced rules: linter, formatter, compiler and editor config.
- The stack: languages, frameworks and test tools, from the manifests.

Read what applies to the changed files and follow it. A nested instruction file applies to its own folder.

### 3. Read the context, not only the diff

For each changed hunk, read the surrounding file. Look for existing code that does the same thing: patterns the change should follow, and markup or logic the change now copies.

### 4. Check the checklist

Report only problems in code the change adds or modifies. Existing problems in untouched code are out of scope.

### 5. Verify every finding

Open the file, grep the usages, read the installed library source when a claim depends on a library. Drop anything you could not confirm. Say what you checked and found fine when that would otherwise be a fair question.

### 6. Report

Use the format below, then stop.

### Large changes

Over ~1000 added lines (lockfiles and generated files excluded), start three Agent reviewers in one message: naming and comments, conventions and design, tests. Brief each with the mode, the exact diff and file-reading commands, any untracked files, the rule docs to read, the always-apply rules and its own checklist section, not your own conclusions. Verify their findings yourself (step 5) before reporting. Under that size, review alone.

## Checklist

**Always apply**, even where existing code does otherwise:

- Every method and function name has a verb.
- Tests follow arrange, act, assert.
- No nested ternaries.

For everything else, rules apply in this order: the repo's docs, then the general conventions of the repo's stack, then this checklist. A checklist item applies only where the first two say nothing.

**Naming**
- Methods and functions start with a verb: a standard one where it fits (get, set, find, insert, update, delete, add, save, check), otherwise another precise verb (build, parse, resolve). Flag nouns: `userTotal()` should be `getUserTotal()`. Only names the language or framework dictates are exempt (constructors, UI components, lifecycle methods).
- Booleans start with is / has / can.
- Names spelled out, no abbreviations (`pct`, `amt`). A name says what the value holds (a count is `...Count`).

**Comments**
- Names carry intent; a comment only where intent or logic is not clear from the code, one short line.
- Flag comments that restate the name or the code, and two comments saying the same thing.
- Docblocks stay accurate (a count described as a list, a changed rule left in the old wording).

**Conventions**
- Every rule in the repo docs and the stack's conventions, e.g. file and component structure, styling, where types and helpers go.
- Match the code around it: same structure as the neighbouring method (extracted variables, early returns).

**Design and maintainability**
- Code now copied in two places: suggest one shared component or function (KISS rule: abstract on the second use).
- New dependencies: needed? Already a transitive dependency? Can a second copy break shared state (registries, singletons)?
- The same rule implemented in two places that cannot share code (e.g. validation in both the API and the UI): do both give the same result? Is each side tested, where it has a test setup?
- Behaviour changes that affect stored data: is the old behaviour already released, so existing data needs handling?

**Tests**

Follow Microsoft's [unit testing best practices](https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices), in any language:
- Arrange, act, assert, in that order, with blank lines between. The act is its own statement, never inside the assertion. For an expected error, the act is the function handed to the assertion.
- One act per test. Several cases of the same behaviour become a parameterized test.
- The name states what is tested, the scenario and the expected result, written in the test framework's style.
- No logic in tests: no conditions, loops, or arithmetic that hides the boundary.
- The simplest input that proves the behaviour, built directly, not with another method under test. No unexplained magic values.
- Shared arrangement in helper methods called by the test, rather than hidden in setup and teardown. Cleanup in teardown is fine.
- Private methods tested through the public ones. Unit tests are fast, isolated and repeatable: no real network, database or clock.

Test value:
- Flag happy-path tests that a boundary test already covers.
- Missing edge, boundary and breaking cases for the new logic.

## Report format

One line: what was checked (PR or branch, diff against which base or since which commit, whether uncommitted changes are included, which rule docs). Then:

```
## Should fix
**1. <claim in a few words>**
[OrderService.php:42](src/Services/OrderService.php#L42) - what is wrong, why it matters, the concrete fix.

**2. <claim in a few words>**
[CartSummary.tsx:18](web/components/CartSummary.tsx#L18) - ...

## Tests
**3. <claim in a few words>**
[test_invoice.py:77](tests/test_invoice.py#L77) - ...

## Nits
- **4.** [OrderMapper.cs:12](src/Mapping/OrderMapper.cs#L12) - ...
```

- Number findings across sections so they can be referred to by number.
- Rank by impact; correctness bugs first if any.
- Each finding names the file and line, the problem, and the fix. Code only when the fix is not obvious.
- Leave out empty sections. If nothing survived verification, say so.
