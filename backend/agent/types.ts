import * as z from "zod";

export const EVENT_TIMEZONE = "Europe/Berlin";

export const EVENT_CATEGORIES = [
  // Nightlife & Music
  "Techno & Club",
  "Live Music", // indie, jazz, classical, pop/rock concerts
  "Bars & Late-night",
  // Arts & Culture
  "Museums & Exhibitions",
  "Galleries",
  "Theater & Performance", // incl. opera, dance, performance art
  "Film Screenings",
  "Cabaret & Comedy",
  // Outdoor & Seasonal
  "Flea Markets",
  "Christmas Markets",
  "Street & Kiez Festivals",
  "Beer Gardens & Outdoor",
  // Food & Drink
  "Food Markets & Pop-ups",
  "Tastings", // wine / beer tastings
  // Community & Niche
  "LGBTQ+",
  "Workshops & Maker Events",
  "Talks & Readings", // lectures, readings, panel discussions
  "Guided Tours",
  "Family",
  "Sports",
  "Politics & Activism",
  // Fallback
  "Miscellaneous",
] as const;

export const EventSchema = z
  .object({
    title: z.string().meta({
      description:
        "Original event name as published. Do not translate it or add the venue or date.",
    }),
    description: z.string().meta({
      description:
        "Short summary of the event in one or two sentences, written in the same language as the source page (sourceLanguage). Do not translate it.",
    }),
    sourceLanguage: z
      .string()
      .regex(/^[a-z]{2}$/)
      .meta({
        description:
          "Two-letter ISO 639-1 code of the language the source page is written in, e.g. 'de' or 'en'.",
      }),
    summaryEn: z.string().meta({
      description:
        "The same one- or two-sentence summary in English. If sourceLanguage is 'en', repeat the description.",
    }),
    source: z.url().meta({
      description:
        "URL of the search result you read this event's facts (date, time, venue) from, copied exactly. If the facts came from several results, use the one that gave the date. Never invent a URL. This may be the same as link or different.",
    }),
    link: z.url().meta({
      description:
        "URL of this single event(the organizer's, venue's or ticket page), taken from the search results. Never invent a URL. Prefer the organizer's own page if it appears in the results; otherwise use the page where the event was found.",
    }),
    category: z.array(z.enum(EVENT_CATEGORIES)).min(1).meta({
      description:
        "One or more categories, best fit first. Pick the most specific labels. Opera and dance go under 'Theater & Performance'; all concerts go under 'Live Music'. Combine labels when several fit (e.g. a queer club night: 'Techno & Club' and 'LGBTQ+'). Use 'Miscellaneous' only if nothing else fits.",
    }),
    venue: z.string().optional().meta({
      description:
        "Name of the venue (e.g. 'Berghain'), not a full address. Omit if unknown.",
    }),
    startDate: z.iso.date().optional().meta({
      description:
        "Date the event starts, format YYYY-MM-DD, e.g. 2026-11-13. For an ongoing event like an exhibition, this is its real opening day, not the first day of the searched date range. Omit if unknown; do not guess.",
    }),
    endDate: z.iso.date().optional().meta({
      description:
        "Last day of a multi-day event that runs continuously (e.g. an exhibition), format YYYY-MM-DD. Must not be before startDate. Omit for single-day events.",
    }),
    startTime: z.iso
      .time()
      .optional()
      .meta({
        description: `Start time in ${EVENT_TIMEZONE} local time, format HH:MM, e.g. 23:00. Omit if unknown; do not guess.`,
      }),
    endTime: z.iso
      .time()
      .optional()
      .meta({
        description: `End time in ${EVENT_TIMEZONE} local time, format HH:MM, e.g. 06:00. If it is earlier than startTime, the event ends the next day. Omit if unknown; do not guess.`,
      }),
  })
  .refine(
    // ISO dates (YYYY-MM-DD) sort alphabetically in date order, so plain
    // string comparison works. Only compare when both dates are present.
    (event) =>
      !event.startDate || !event.endDate || event.endDate >= event.startDate,
    { message: "endDate must not be before startDate", path: ["endDate"] },
  );

export const EventListSchema = z.array(EventSchema);

export type Event = z.infer<typeof EventSchema>;

export type EventList = Array<Event>;
