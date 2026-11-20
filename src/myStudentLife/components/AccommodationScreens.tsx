// =============================================================================
// The four "Student Accommodation" screens (the second tab of My Student Life): an overview, on-campus housing, renting nearby,
// and move-in costs and tips. Each screen shows one block per university on the pathway. Every figure is simulated.
// =============================================================================
import type { ReactNode } from 'react';
import type { AccommodationSection, RentRange, UniAccommodation } from '../accommodation/types';
import { MediaSlotCarousel } from './MediaSlotCarousel';

export const ACCOMMODATION_LABELS = ['Overview', 'On-Campus Housing', 'Renting Nearby', 'Move-in & Tips'];

const COUNTRY_LABEL = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' } as const;
const COUNTRY_FLAG = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' } as const;

function money(info: UniAccommodation, range: RentRange): string {
  const n = (v: number) => v.toLocaleString('en-GB');
  return `${info.symbol}${n(range.min)}–${n(range.max)}`;
}

/** The range in ringgit, shown beside a foreign-currency figure. Empty for Malaysia. */
function inRinggit(info: UniAccommodation, range: RentRange): string {
  if (info.currency === 'MYR') return '';
  const n = (v: number) => (Math.round((v * info.toMyr) / 100) * 100).toLocaleString('en-GB');
  return ` (about RM${n(range.min)}–${n(range.max)})`;
}

function SimulatedNote() {
  return <p className="student-life-accom__simulated">Simulated information: illustrative figures for planning, not real listings or quotes.</p>;
}

function Block({ section, children }: { section: AccommodationSection; children: (info: UniAccommodation) => ReactNode }) {
  const { info } = section;
  return (
    <div className="student-life-accom__block">
      <h3 className="student-life-accom__uni">{section.universityName}</h3>
      {info ? (
        <>
          <p className="student-life-accom__place">
            {COUNTRY_FLAG[info.country]} {info.city}, {info.region}, {COUNTRY_LABEL[info.country]}
          </p>
          {children(info)}
        </>
      ) : (
        <p className="student-life-accom__unknown">We don’t know where this university is, so we can’t suggest places to stay.</p>
      )}
    </div>
  );
}

function Empty() {
  return <p className="student-life-accom__unknown">Choose a university on your pathway to see where students stay.</p>;
}

function Screen({ heading, sections, children }: { heading: string; sections: AccommodationSection[]; children: (section: AccommodationSection) => ReactNode }) {
  return (
    <section className="student-life-screen">
      <h2 className="student-life-screen__heading">{heading}</h2>
      <SimulatedNote />
      {sections.length === 0 ? <Empty /> : sections.map((s) => <div key={s.key}>{children(s)}</div>)}
    </section>
  );
}

export function AccommodationOverviewScreen({ sections }: { sections: AccommodationSection[] }) {
  return (
    <Screen heading="Overview" sections={sections}>
      {(section) => (
        <Block section={section}>
          {(info) => (
            <>
              <div className="student-life-beat__media">
                <MediaSlotCarousel atomId={`accom:${section.key}:overview:${info.country}:${info.photoPlace}`} slots={[{ label: `PHOTO: student accommodation near ${section.universityName}` }]} />
              </div>
              <p className="student-life-beat__para">{info.headline}</p>
              <div className="student-life-accom__stat">
                <span className="student-life-accom__stat-label">Estimated monthly living cost</span>
                <strong>
                  {money(info, info.monthlyBudget)}
                  {inRinggit(info, info.monthlyBudget)}
                </strong>
                <span className="student-life-accom__stat-note">A room, food, local travel and everyday extras.</span>
              </div>
            </>
          )}
        </Block>
      )}
    </Screen>
  );
}

export function AccommodationOnCampusScreen({ sections }: { sections: AccommodationSection[] }) {
  return (
    <Screen heading="On-Campus Housing" sections={sections}>
      {(section) => (
        <Block section={section}>
          {(info) => (
            <>
              <div className="student-life-beat__media">
                <MediaSlotCarousel atomId={`accom:${section.key}:halls:${info.country}:${info.photoPlace}`} slots={[{ label: `PHOTO: a typical room at ${info.onCampus.name}` }]} />
              </div>
              <h4 className="student-life-accom__sub">{info.onCampus.name}</h4>
              <p className="student-life-beat__para">{info.onCampus.availability}.</p>
              {info.onCampus.rooms.length > 0 && (
                <table className="student-life-accom__table">
                  <tbody>
                    {info.onCampus.rooms.map((room) => (
                      <tr key={room.type}>
                        <th scope="row">
                          {room.type}
                          <span>{room.note}</span>
                        </th>
                        <td>
                          {money(info, room.monthly)}
                          <span>a month</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <ul className="student-life-accom__list">
                {info.onCampus.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </>
          )}
        </Block>
      )}
    </Screen>
  );
}

export function AccommodationRentingScreen({ sections }: { sections: AccommodationSection[] }) {
  return (
    <Screen heading="Renting Nearby" sections={sections}>
      {(section) => (
        <Block section={section}>
          {(info) => (
            <>
              <div className="student-life-beat__media">
                <MediaSlotCarousel atomId={`accom:${section.key}:renting:${info.country}:${info.photoPlace}`} slots={[{ label: `PHOTO: a street in ${info.areas[0].name}` }]} />
              </div>
              {info.areas.map((area) => (
                <div key={area.name} className="student-life-accom__area">
                  <div className="student-life-accom__area-head">
                    <strong>{area.name}</strong>
                    <span>{area.travel}</span>
                  </div>
                  <p className="student-life-accom__area-vibe">{area.vibe}</p>
                  <table className="student-life-accom__table student-life-accom__table--compact">
                    <tbody>
                      <tr>
                        <th scope="row">Shared room</th>
                        <td>{money(info, area.sharedRoom)}</td>
                      </tr>
                      <tr>
                        <th scope="row">Private room</th>
                        <td>{money(info, area.privateRoom)}</td>
                      </tr>
                      <tr>
                        <th scope="row">Studio</th>
                        <td>{money(info, area.studio)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ))}
              <p className="student-life-accom__fine">Monthly rent, in {info.currency}. Travel times are to the campus.</p>
            </>
          )}
        </Block>
      )}
    </Screen>
  );
}

export function AccommodationMoveInScreen({ sections }: { sections: AccommodationSection[] }) {
  return (
    <Screen heading="Move-in & Tips" sections={sections}>
      {(section) => (
        <Block section={section}>
          {(info) => (
            <>
              <dl className="student-life-accom__facts">
                <div>
                  <dt>Deposit</dt>
                  <dd>{info.moveIn.deposit}</dd>
                </div>
                <div>
                  <dt>Bills</dt>
                  <dd>{info.moveIn.bills}</dd>
                </div>
                <div>
                  <dt>Getting around</dt>
                  <dd>{info.moveIn.transport}</dd>
                </div>
                <div>
                  <dt>Contract</dt>
                  <dd>{info.moveIn.contract}</dd>
                </div>
              </dl>
              <h4 className="student-life-accom__sub">Where to look</h4>
              <ul className="student-life-accom__list">
                {info.moveIn.howToFind.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <h4 className="student-life-accom__sub">Tips</h4>
              <ul className="student-life-accom__list">
                {info.moveIn.tips.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className="student-life-accom__warning">⚠ {info.moveIn.scamWarning}</p>
            </>
          )}
        </Block>
      )}
    </Screen>
  );
}
