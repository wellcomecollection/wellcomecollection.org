// ESLint custom rule: Enforce kebab-case data-component attribute in /components/*/index.tsx files
// ---------------------------------------------------------------------------------------------
// This rule was written by Copilot following user instructions.
// Gareth and Raph agreed that because it was a nice to have, if it caused issues we could always remove it.
//
// Rule summary:
//   - Requires at least one JSX element in each /components/**/index.tsx (or .ts) file to have a kebab-case data-component attribute.
//   - Ignores files in /components/styled.
//   - Allows opt-out with a comment: // eslint-data-component: intentionally omitted
//   - Warns if the data-component value is not kebab-case.
//   - Only checks files matching the recursive /components/ path pattern.

module.exports = {
  // Rule name: data-component-declared
  'data-component-declared': {
    meta: {
      type: 'problem',
      docs: {
        description:
          'Require data-component attribute on root JSX of default export in index files, unless intentionally omitted',
        category: 'Best Practices',
        recommended: true,
      },
      fixable: 'code',
      schema: [],
      messages: {
        intentionallyOmitted: 'data-component attribute intentionally omitted.',
        notKebabCase:
          'data-component value "{{actualValue}}" is not kebab-case. Use kebab-case (e.g., my-component).',
      },
    },

    create(context) {
      const filename = context.filename;

      // Regex explanation:
      //   - /components/ : must be in a components folder
      //   - (?!styled/)  : negative lookahead to skip styled subfolder
      //   - (?:[^/]+/)*  : match any subfolder(s) recursively
      //   - index.tsx?   : must be index.tsx or index.ts
      if (
        !/\/components\/(?!styled\/)(?:[^/]+\/)*index\.tsx?$/.test(filename)
      ) {
        // Not a target file, do nothing
        return {};
      }
      let found = false; // Tracks if a valid data-component was found
      let intentionallyOmitted = false; // Tracks if opt-out comment is present

      // Helper: Check if a string is kebab-case
      function isKebabCase(str) {
        return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(str);
      }

      return {
        // On program start, check for opt-out comment
        Program() {
          const sourceCode = context.sourceCode;
          const comments = sourceCode.getAllComments();
          intentionallyOmitted = comments.some(comment =>
            /eslint-data-component:\s*intentionally omitted/i.test(
              comment.value
            )
          );
        },
        // Visit each JSX element, look for data-component attribute
        JSXElement(node) {
          if (found) return; // Only need to find one valid or invalid occurrence
          if (node.openingElement && node.openingElement.attributes) {
            const attr = node.openingElement.attributes.find(
              a =>
                a.type === 'JSXAttribute' &&
                a.name &&
                a.name.name === 'data-component'
            );
            if (attr && attr.value && attr.value.type === 'Literal') {
              if (isKebabCase(attr.value.value)) {
                found = true; // Valid kebab-case found
              } else {
                // Found, but not kebab-case: warn and stop further checks
                context.report({
                  node: attr,
                  messageId: 'notKebabCase',
                  data: { actualValue: attr.value.value },
                });
                found = true; // Prevent duplicate errors for the same file
              }
            }
          }
        },
        // On program exit, if no valid data-component and not opted out, report error
        'Program:exit'() {
          if (intentionallyOmitted) return;
          if (!found) {
            context.report({
              loc: { line: 1, column: 0 },
              message:
                'At least one JSX element must have a kebab-case data-component attribute.',
            });
          }
        },
      };
    },
  },

  /**
   * Wants a blank line above a comment that follows a statement. Only looks
   * between statements (in a file, function body or other block), not between
   * fields in a type, properties in an object or props in JSX, where a blank
   * line would split a list that reads as one. Directive comments
   * (eslint-disable-next-line, @ts-expect-error, ...) belong to the line below,
   * so they're left alone, and so are comments between two imports, as
   * import-x/order doesn't allow a blank line inside a group of imports.
   */
  'blank-line-before-comment': {
    meta: {
      type: 'layout',
      docs: {
        description:
          'Require a blank line above a comment that follows a statement',
      },
      fixable: 'whitespace',
      schema: [],
      messages: {
        missingBlankLine: 'Add a blank line above this comment.',
      },
    },

    create(context) {
      const sourceCode = context.sourceCode;
      const DIRECTIVE =
        /^\s*(eslint[\s-]|@ts-|prettier-ignore|istanbul |c8 |v8 )/;

      function checkStatements(statements) {
        for (let i = 1; i < statements.length; i++) {
          const previous = statements[i - 1];
          const current = statements[i];

          if (
            previous.type === 'ImportDeclaration' &&
            current.type === 'ImportDeclaration'
          ) {
            continue;
          }

          const [comment] = sourceCode
            .getCommentsBefore(current)
            .filter(c => c.loc.start.line > previous.loc.end.line);

          if (!comment || DIRECTIVE.test(comment.value)) continue;

          const above = sourceCode.getTokenBefore(comment, {
            includeComments: true,
          });

          if (comment.loc.start.line - above.loc.end.line > 1) continue;

          context.report({
            loc: comment.loc,
            messageId: 'missingBlankLine',
            fix: fixer => {
              const lineStart = comment.range[0] - comment.loc.start.column;
              return fixer.insertTextBeforeRange([lineStart, lineStart], '\n');
            },
          });
        }
      }

      return {
        Program: node => checkStatements(node.body),
        BlockStatement: node => checkStatements(node.body),
        StaticBlock: node => checkStatements(node.body),
        SwitchCase: node => checkStatements(node.consequent),
        TSModuleBlock: node => checkStatements(node.body),
      };
    },
  },
};
