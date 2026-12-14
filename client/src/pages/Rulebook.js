import React from 'react';
import rulebookContent from './rulebookContent';

function Rulebook() {
  const {
    title,
    subtitle,
    updated,
    sections,
  } = rulebookContent;

  return (
    <div className="bg-white min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <header className="mb-10 border-b pb-6">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900">
            {title}
          </h1>
          <p className="mt-2 text-lg text-cwl-navy font-semibold">{subtitle}</p>
          <p className="mt-1 text-sm text-gray-500">
            {`Updated ${updated}`}
          </p>
        </header>

        <div className="lg:grid lg:grid-cols-[240px_1fr] lg:gap-10">
          <nav
            aria-label="Table of contents"
            className="mb-8 lg:mb-0 lg:sticky lg:top-20 lg:self-start bg-gray-50 border border-gray-200 rounded-lg p-4"
          >
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">
              Contents
            </h2>
            <ul className="space-y-2">
              {sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="block text-sm text-gray-700 hover:text-cwl-navy hover:underline"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <article className="text-gray-800 leading-relaxed space-y-10">
            {sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-20"
              >
                <h2 className="text-2xl font-bold text-gray-900 border-b pb-2 mb-4">
                  {section.title}
                </h2>
                <ol className="space-y-3">
                  {section.rules.map((rule, idx) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <li key={idx} className="text-gray-800">
                      <span className="font-semibold text-cwl-navy mr-2">
                        {`${idx + 1}.`}
                      </span>
                      {rule.text}
                      {rule.subRules && (
                        <ul className="mt-2 space-y-1 ml-6 text-gray-700">
                          {rule.subRules.map((sub, subIdx) => (
                            // eslint-disable-next-line react/no-array-index-key
                            <li key={subIdx}>
                              <span className="mr-2">&bull;</span>
                              {sub}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            ))}

            <footer className="pt-6 border-t text-sm text-gray-500 italic">
              Situations not covered above are decided by majority vote of
              players on the field, with the commissioner (or designated league
              officers) making the final ruling if needed. Rules may be
              amended with the agreement of all players.
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
}

export default Rulebook;
