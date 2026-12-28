# Coding Agent Instructions

## Build/Test Commands

- Build Storybook: `yarn build`
- Run Storybook: `yarn start`
- Format code: `yarn format`
- Run all unit tests: `yarn test`
- Typescript check: `yarn ts`
- Run linter: `yarn lint`

## Code Style Guidelines

- Use the conventions in .prettierrc or run the format command after changes.
- Avoid adding comments that say obvious things about what the code does.
- Prefer const-assigned arrow functions over function declarations.
- Prefer imperative present tense in commit titles and in the parts of commit bodies that say what is changing.
- When a hook's dependency array would list individual strings (`strings.FOO`), list `strings` instead.
- Use `sx` instead of MUI system props, which are removed in MUI 9. For example, write
  `<Box sx={{ textAlign: 'left' }}>` instead of `<Box textAlign='left'>`. Keep component-owned props, such as
  `fontSize='small'` on `SvgIcon`, as props.
- Write `sx` objects on one line when they fit. Prettier preserves multiline objects when there's a newline after the
  opening brace, so start on one line and let Prettier wrap as needed.

## Workflow

Check whether the current repo is using Jujutsu (jj) rather than plain git; if so, prefer jj commands for examining
history and checkpointing your work.

Install new dependencies with `yarn` instead of `npm`.

Don't put ticket numbers (e.g. `SW-1234`) in branch names; link the ticket in the PR description instead.

Format the code, run the typescript checker, and run the linter when you're done working. There's no need to rerun tests
after code formatting.

## Internationalization

- Add new strings to `src/strings/csv/en.csv` and run `yarn translate` afterward
- Before adding a string, check whether an existing one already has the same text
- Name strings after their text, not the feature using them, so they can be reused (e.g. `{0} days` should be `X_DAYS`,
  not `<feature-name>_DAYS`). Use feature-specific names only for text that is specific to that feature, such as
  `SPECIES_DENSITY_WARNING_MESSAGE`.

## Pull Requests

PR descriptions should focus on why the change was needed and what changed at a high level. Don't talk about choices
that were considered and ruled out, and don't go into detail about the actual implementation; people can read the code
diff to see low-level details.

We use stacked pull requests for changes of significant size. Stacks should be organized such that merging the first
part of the stack still leaves the code base in a working, deployable state. That is, no PR in a stack can leave the
system nonfunctional.

A stack of PRs should represent a clear, logical sequence of internally-consistent incremental steps that add up to the
desired goal. It is expected for later PRs in a stack to depend on earlier ones. It's also fine for a PR to include
small amounts of temporary code that gets rewritten or removed by later PRs, if that helps the earlier PRs stay
coherent.

When possible, keep each PR in a stack under 350 lines of changes. 350 lines is a maximum, not a minimum; it's fine to
split a change into smaller chunks than that. A PR doesn't have to be a user-visible vertical slice to count as
complete: a PR that adds a component and its stories, followed by one that uses it in another component, is fine as
long as each one builds, passes tests, and leaves the library working. Once the first draft of a change exists, check
the size of each PR (e.g., `jj diff --stat -r <rev>` or `git diff --shortstat <base>`) and split any that are over the
limit before asking anyone to review it. Check again after reworking a PR. If review fixes push a PR over the limit,
move the parts that can stand on their own, such as new tests or follow-up behavior, into a new PR on top instead of
growing the reviewed one. If a PR can't be split sensibly (e.g., a generated file, a mechanical rename, or a change
whose parts don't work on their own), it's okay to go over the limit; say why in the PR description.

If the repo is using jj, you can use jj commands to manage the stack of revisions, including splitting, combining, and
reordering revisions.

Unless specifically requested by a human, once a PR has been created and a human has started reviewing it, don't amend,
squash, or otherwise rewrite its existing commits. Add new commits on top instead, so reviewers can see exactly what
changed in response to their comments.

Write each PR's first commit message so it can be used unchanged as the squash-merge message: an imperative title, then
a body that says why the change is needed, wrapped at 72 columns. Later commits that address review comments can
describe just their own change. Keep any `Co-authored-by:` trailer on its own unwrapped line at the end. When a human
asks you to squash a PR, squash it to a single commit whose message describes the PR's final diff, not the first draft
or the review history.

Only push or submit PRs if the user specifically requests it or if you are running as an automated job specifically
intended to create pull requests; otherwise the user will create the PRs manually.
