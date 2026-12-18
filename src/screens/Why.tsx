import { Link, useLocation, useParams } from "react-router-dom";
import type { ReactNode } from "react";
import type { Economics, Fact, FieldBundle, Option, Scenario } from "../data/types";
import { SCENARIOS, sequencesOf } from "../data/types";
import { optionMoney, yieldLift } from "../money/money";
import { buildPath } from "../ranking/diagnose";
import { rankOptions } from "../ranking/rank";
import { reasonsFor } from "../ranking/reasons";
import { ReasonList } from "../components/Reasons";
import { useLang, useT } from "../i18n";
import { sourceText } from "../i18n/sources";
import { useAppState, useTo } from "../state/useAppState";
import { CropName, CropSequence, OptionName, Slotted, optionWords } from "../components/Crops";
import { PlaceholderNote, ScaleBadge, SourceButton, YoursTag, formatNumber, rangeText, unitText, valueText } from "../components/FactParts";
import { BackIcon, ChevronIcon, FindingIcon } from "../components/Icons";
import { HOT_DAY_LABELS, HotDaysTerm, RichText } from "../components/Term";
import { Fold } from "../components/Fold";
import { SETTINGS_PATH, settingsFrom } from "./settings/path";
import { unknownsFor } from "../data/caveats";
import { AreaNote } from "../components/BundleProvider";
import { StripMap } from "../components/StripMap";

/** Two facts that are the same figure: same number, unit, scale, period, range and dataset (labels may differ). */
function sameFigure(a: Fact, b: Fact): boolean {
  return (
    a.value === b.value && a.unit === b.unit && a.scale === b.scale && a.asOf === b.asOf &&
    String(a.range) === String(b.range) && a.source.dataset === b.source.dataset && a.source.resolution === b.source.resolution
  );
}

/** A fact in full: label, value, range, scale badge, dataset and resolution, date, confidence. */
export function FactRow({ fact, perYear = false, flowerHigh }: { fact: Fact; perYear?: boolean; flowerHigh?: FieldBundle["year"]["flowerHigh"] }) {
  const t = useT();
  const lang = useLang();
  const range = rangeText(fact, lang);
  const unit = `${unitText(fact.unit, t)}${perYear ? t("unit.perYear") : ""}`;
  return (
    <li className="py-2 border-b border-line last:border-b-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-body">
          {fact.label && HOT_DAY_LABELS.includes(fact.label) ? (
            <HotDaysTerm high={flowerHigh}>{t(fact.label)}</HotDaysTerm>
          ) : fact.label ? (
            <RichText text={t(fact.label)} />
          ) : null}
        </span>
        <span className="text-right whitespace-nowrap">
          <span className="text-big font-bold">{valueText(fact, t, lang)}</span>
          {unit ? <span className="text-small font-bold"> {unit}</span> : null}
        </span>
      </div>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-small text-ink-soft">
        <ScaleBadge scale={fact.scale} />
        {range ? (
          <span>
            {t("common.range")} {range}
          </span>
        ) : null}
        {/* Dataset, date and confidence wait in a bubble, so the row is the figure and little else. */}
        {fact.edited ? <YoursTag /> : <SourceButton fact={fact} />}
        {fact.placeholder ? <span className="font-bold text-warn">*</span> : null}
      </div>
    </li>
  );
}

/** The sums behind the income figure, year by year, on one hectare. */
function MoneyWorking({ option, economics }: { option: Option; economics: Economics }) {
  const t = useT();
  const lang = useLang();
  const to = useTo();
  const [state] = useAppState();
  const { pathname } = useLocation();
  const money = optionMoney(option, economics, state.money, state.extras);
  const n = (v: number) => formatNumber(Math.round(v), lang);
  // The studies behind any extra durum grain after a legume, each named once.
  const liftSources = [
    ...new Map(
      sequencesOf(option).flatMap((sequence) => sequence.flatMap((_, i) => {
        const lifted = yieldLift(sequence, i, economics);
        return lifted ? [[lifted.fact.source.dataset, lifted.fact.source] as const] : [];
      })),
    ).values(),
  ];
  return (
    <div className="py-2" data-testid="money-working">
      <p className="flex flex-wrap items-center justify-between gap-2 text-small font-bold text-ink-soft">
        <span>{t("money.working")} · €/ha</span>
        <ScaleBadge scale={option.facts.income.scale} long />
      </p>
      <table className="w-full mt-1 text-small border-collapse">
        <thead>
          <tr className="text-left border-b border-line">
            <th className="py-1 pr-1 font-bold">{t("money.year")}</th>
            <th className="py-1 px-1 font-bold text-right">{t("money.sales")}</th>
            <th className="py-1 px-1 font-bold text-right">{t("money.costs")}</th>
            <th className="py-1 px-1 font-bold text-right">{t("money.support")}</th>
            <th className="py-1 pl-1 font-bold text-right">{t("money.total")}</th>
          </tr>
        </thead>
        <tbody>
          {money.years.map((y, i) => (
            <tr key={i} className="border-b border-line">
              <td className="py-1 pr-1">
                <CropName crop={y.crop} iconClassName="w-4 h-4" wrap />
                {y.beside ? (
                  <span className="block" data-testid="money-beside">
                    + <CropName crop={y.beside} iconClassName="w-4 h-4" wrap />
                  </span>
                ) : null}
                <span className="block text-ink-soft">{option.firstHarvestYear + i}</span>
                {y.lift > 0 && y.after ? (
                  <span className="block text-ink-soft" data-testid="money-lift">
                    {t("money.lift", { n: formatNumber(y.lift, lang), crop: t(`crop.${y.after}`).toLowerCase() })}
                  </span>
                ) : null}
              </td>
              <td className="py-1 px-1 text-right">{n(y.sales)}</td>
              <td className="py-1 px-1 text-right">−{n(y.costs)}</td>
              <td className="py-1 px-1 text-right">{n(y.support.reduce((sum, s) => sum + s.amount, 0))}</td>
              <td className="py-1 pl-1 text-right font-bold">{n(y.margin)}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={4} className="py-1 pr-1 font-bold">
              {t("money.perYear")}
            </td>
            <td className="py-1 pl-1 text-right font-bold">{n(money.perYear)}</td>
          </tr>
        </tbody>
      </table>
      {/* what the three columns hold, in plain words: one tap away, so the table stays short */}
      <details className="mt-2 text-small text-ink-soft">
      <summary className="py-2 font-bold text-ink cursor-pointer">{t("money.keyHead")}</summary>
      <ul data-testid="money-key">
        {(["sales", "costs", "support"] as const).map((column) => (
          <li key={column}>
            <span className="font-bold text-ink">{t(`money.${column}`)}:</span> {t(`money.${column}Means`)}
          </li>
        ))}
        {option.strips ? (
          <li data-testid="money-strips">
            <span className="font-bold text-ink">{t("money.stripsWord")}:</span> {t("money.stripsMeans")}
          </li>
        ) : null}
        {liftSources.length ? (
          <li data-testid="money-lift-source">
            <span className="font-bold text-ink">{t("money.liftWord")}:</span> {t("money.liftMeans")}{" "}
            {liftSources.map((source, i) => (
              <span key={source.dataset}>
                {i > 0 ? "; " : ""}
                {source.url ? (
                  <a href={source.url} target="_blank" rel="noreferrer" className="underline">
                    {sourceText(source.dataset, lang)}
                  </a>
                ) : (
                  sourceText(source.dataset, lang)
                )}
              </span>
            ))}
            .
          </li>
        ) : null}
      </ul>
      </details>
      <Link
        to={to(SETTINGS_PATH)}
        state={settingsFrom(pathname, null)}
        data-testid="money-change"
        className="mt-1 inline-flex items-center gap-1 min-h-11 font-bold text-body underline underline-offset-4"
      >
        {t("money.change")}
        <ChevronIcon className="w-4 h-4" />
      </Link>
    </div>
  );
}

/** The first section stands open; the others (`fold`) are rows that open on a tap. */
function Section({ title, fold = false, children }: { title: string; fold?: boolean; children: ReactNode }) {
  if (fold) {
    return (
      <Fold title={title}>
        <div className="px-4 pb-3">{children}</div>
      </Fold>
    );
  }
  return (
    <section className="px-4 pt-4">
      <h2 className="text-big mb-1 pb-1 border-b-2 border-line-strong">{title}</h2>
      {children}
    </section>
  );
}

export default function Why({ bundle }: { bundle: FieldBundle }) {
  const t = useT();
  const to = useTo();
  const [state] = useAppState();
  const { optionId } = useParams();
  const option = bundle.options.find((o) => o.id === optionId);

  const back = (
    <Link to={to("/options")} className="inline-flex items-center gap-1 min-h-11 px-3 font-bold text-body">
      <BackIcon className="w-5 h-5" />
      {t("why.back")}
    </Link>
  );

  if (!option) {
    return (
      <div className="flex flex-col flex-1">
        {back}
        <p className="px-4 py-4 text-big">{t("why.notFound")}</p>
      </div>
    );
  }

  const { ranked, removed, repeats } = rankOptions({
    options: bundle.options,
    limits: state.limits,
    priorities: state.priorities,
    lastCrop: state.lastCrop,
    intercrops: state.intercrops,
  });
  const repeated = repeats.some((o) => o.id === option.id);
  const item = ranked.find((r) => r.option.id === option.id);
  // A shared link can open an option the farmer's limits have ruled out; say so before anything else.
  const ruledOutBy = removed.find((r) => r.option.id === option.id)?.by ?? [];
  const finding = bundle.findings.find((f) => f.addressedBy.includes(option.id)) ?? bundle.findings[0];
  const facts = option.facts;
  // The best rotation in a usual, a dry and the driest year (the Field year screen has the weather behind them).
  const bestIn = (scenario: Scenario) =>
    rankOptions({
      options: bundle.options,
      limits: state.limits,
      priorities: state.priorities,
      scenario,
      lastCrop: state.lastCrop,
      intercrops: state.intercrops,
    }).ranked[0];
  const years = SCENARIOS.map((scenario) => ({ scenario, best: bestIn(scenario) }));
  const holds = years[0].best && years.every((y) => y.best?.option.id === years[0].best?.option.id) ? years[0].best : undefined;
  // What the satellite and weather data found on this field, step by step (the farmer's own priorities are not
  // repeated back to them as findings).
  const found = finding ? buildPath(finding, state.limits, state.priorities).filter((k) => !k.startsWith("path.priority.")) : [];
  // The finding's own figure heads the evidence; the shared evidence list holds the same figure again (hot days or
  // bare months), so the repeat is left out.
  const evidence = finding ? option.why.evidence.filter((f) => !sameFigure(f, finding.fact)) : option.why.evidence;
  const allFacts = [...Object.values(facts), ...evidence, ...(finding ? [finding.fact] : [])];

  return (
    <div className="flex flex-col flex-1">
      {back}
      <div className="px-4 pb-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-head">
            <OptionName option={option} />
          </h1>
          <p className="flex flex-wrap gap-2 mt-1">
            {item?.best ? (
              <span className="px-1.5 bg-best text-on-best text-small font-bold rounded-sm">{t("options.best")}</span>
            ) : null}
            {option.isCurrent ? (
              <span className="px-1.5 border border-line-strong text-small font-bold rounded-sm">{t("options.current")}</span>
            ) : null}
            {option.supportTag ? <span className="text-small font-bold">{t("options.supportLong")}</span> : null}
          </p>
        </div>
        <CropSequence option={option} size="lg" />
      </div>
      <AreaNote bundle={bundle} />
      {ruledOutBy.length > 0 ? (
        <p role="alert" data-testid="why-ruled-out" className="mx-4 mb-2 px-3 py-2 bg-warn text-on-warn font-bold text-body rounded-sm">
          {t("why.ruledOut", { limits: ruledOutBy.map((l) => t(`limit.${l}`)).join(", ") })}
        </p>
      ) : null}
      {repeated ? (
        <p role="alert" data-testid="why-left-out" className="mx-4 mb-2 px-3 py-2 bg-warn text-on-warn font-bold text-body rounded-sm">
          <Slotted text={t("options.repeat")} slots={{ crop: <CropName crop={option.sequence[0]} /> }} />
        </p>
      ) : null}

      {/* Held sideways: the numbers and the reasons on the left, the evidence and the rest on the right. */}
      <div data-testid="two-cols" className="flex flex-col phone-land:grid phone-land:grid-cols-2 phone-land:items-start phone-land:gap-x-2">
      <div className="flex flex-col min-w-0">
      <Section title={t("why.h.suggested")}>
        <div className="my-2">
          <ReasonList
            reasons={reasonsFor(option, bundle.options.find((o) => o.isCurrent), state.priorities)}
            option={option}
            testId="why-reasons"
          />
        </div>
        <p className="my-2 text-body text-ink-soft" data-testid="why-ranking">{t("why.ranking")}</p>
        {found.length ? (
          <div className="my-2" data-testid="why-path">
            <h3 className="text-small font-bold uppercase tracking-wider text-ink-soft">{t("why.found")}</h3>
            <ul className="mt-1 flex flex-col gap-1">
              {found.map((key) => (
                <li key={key} className="flex gap-2 text-body">
                  <FindingIcon titleKey={finding?.title ?? ""} className="w-5 h-5 flex-none mt-0.5" />
                  <span>
                    <RichText text={t(key)} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <p className="text-body py-2">
          <RichText text={t(option.why.suggested)} />
        </p>
      </Section>

      {/* An intercrop drawn on the farmer's own field: where each crop goes this year, and the swap next year. */}
      {option.strips ? <StripMap option={option} bundle={bundle} /> : null}

      {/* Whether the answer survives a dry year: the one weather question that changes a decision. */}
      <section className="mx-4 mt-4 p-3 bg-surface border border-line rounded-box" data-testid="why-years">
        <h2 className="text-big">{t("why.dryHead")}</h2>
        <ul className="mt-2 grid grid-cols-3 gap-2 text-center">
          {years.map(({ scenario, best }) => (
            <li key={scenario} className="px-1 py-2 rounded-box bg-sunk" data-testid={`why-year-${scenario}`} data-option-id={best?.option.id}>
              <span className="block text-small text-ink-soft">{t(`year.kind.${scenario}`)}</span>
              <span className="block text-small font-bold break-words">{best ? optionWords(best.option, t) : t("common.noData")}</span>
            </li>
          ))}
        </ul>
        {holds ? (
          <p className="mt-2 text-body" data-testid="why-years-holds">
            <Slotted text={t("year.holds")} slots={{ option: <OptionName option={holds.option} /> }} />
          </p>
        ) : null}
        <Link to={to("/year")} data-testid="why-year-link" className="mt-1 min-h-11 inline-flex items-center gap-1 font-bold text-body underline underline-offset-4">
          {t("why.dryMore")}
          <ChevronIcon className="w-4 h-4" />
        </Link>
      </section>

      <p className="px-4 pt-4 pb-2 text-small font-bold uppercase tracking-wider text-ink-soft">{t("why.moreHead")}</p>
      <div className="border-t border-line" />
      <Section fold title={t("why.numbers")}>
        <ul>
          <FactRow fact={facts.income} perYear />
        </ul>
        {bundle.economics ? <MoneyWorking option={option} economics={bundle.economics} /> : null}
        <ul>
          <FactRow fact={facts.water} />
          <FactRow fact={facts.nitrogen} />
          <FactRow fact={facts.risk} />
        </ul>
      </Section>

      </div>
      <div className="flex flex-col min-w-0">
      <Section fold title={t("why.h.evidence")}>
        {finding ? (
          <div className="flex gap-2 py-2">
            <FindingIcon titleKey={finding.title} className="w-6 h-6 flex-none" />
            <p className="text-body">
              <span className="font-bold">{t(finding.title)}.</span> {t(finding.detail)}
            </p>
          </div>
        ) : null}
        <ul>
          {finding ? <FactRow fact={finding.fact} flowerHigh={bundle.year.flowerHigh} /> : null}
          {evidence.map((f, i) => (
            <FactRow key={i} fact={f} flowerHigh={bundle.year.flowerHigh} />
          ))}
        </ul>
      </Section>


      <Section fold title={t("why.h.benefits")}>
        <ul data-testid="why-benefits">
          {option.why.benefits.map((f, i) => (
            <FactRow key={i} fact={f} flowerHigh={bundle.year.flowerHigh} />
          ))}
        </ul>
      </Section>

      <Section fold title={t("why.h.unknowns")}>
        <ul className="list-disc pl-5 py-1 text-body">
          {unknownsFor(option).map((k) => (
            <li key={k} className="py-0.5">
              {t(k)}
            </li>
          ))}
        </ul>
      </Section>


      <Section fold title={t("why.h.check")}>
        <ul className="list-disc pl-5 py-1 text-body" data-testid="why-check">
          {option.why.checkLocally.map((k) => (
            <li key={k} className="py-0.5">
              {t(k)}
            </li>
          ))}
        </ul>
      </Section>

      <div className="px-4 py-3">
        <PlaceholderNote facts={allFacts} />
      </div>
      </div>
      </div>
    </div>
  );
}
