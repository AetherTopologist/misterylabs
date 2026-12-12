/**
 * Preliminary bibliography for EVERT.
 * Entries were checked against publisher or archive records.
 * Nothing here is embedded. No third-party visualization code or media is vendored.
 */

export type EvertReference = {
  id: string;
  citation: string;
  href?: string;
  use: string;
  reuse: string;
};

export const REFERENCES: EvertReference[] = [
  {
    id: "smale-1959",
    citation:
      "Smale, Stephen. “A Classification of Immersions of the Two-Sphere.” Transactions of the American Mathematical Society 90, no. 2 (1959): 281–290. DOI 10.1090/S0002-9947-1959-0104227-9.",
    href: "https://doi.org/10.1090/S0002-9947-1959-0104227-9",
    use: "Existence of a regular homotopy turning an immersed two-sphere inside out in Euclidean 3-space.",
    reuse: "Citation only. American Mathematical Society. Not reproduced.",
  },
  {
    id: "outside-in",
    citation:
      "Levy, Silvio, Delle Maxwell, and Tamara Munzner, dirs. Outside In. Minneapolis: The Geometry Center, University of Minnesota, 1994–1995. Distributed by A. K. Peters. Mathematical idea: William Thurston’s corrugations.",
    href: "https://www.math.stonybrook.edu/CDproject/OvUM/cool-links/www.geom.umn.edu/docs/outreach/oi/index.html",
    use: "An explicit, visual construction of a sphere eversion. The film is the public account of Thurston’s corrugations this module points to.",
    reuse: "Not embedded. The Geometry Center page is copyright 1995–1996, all rights reserved. Nathaniel Thurston’s eversion code is not vendored.",
  },
  {
    id: "levy-history",
    citation:
      "Levy, Silvio. “A brief history of sphere eversions.” Geometry Center note accompanying Outside In, 1995.",
    href: "https://www.math.stonybrook.edu/CDproject/OvUM/cool-links/www.geom.umn.edu/docs/outreach/oi/history.html",
    use: "Secondary history: Smale’s existence proof, Shapiro’s unpublished eversion, Morin’s halfway models, and Thurston’s corrugations. Used so R0 does not invent a Morin paper it has not checked.",
    reuse: "Citation only. Copyright 1995–1996 The Geometry Center. The page text is not copied into this repository.",
  },
  {
    id: "penrose-conformal",
    citation:
      "Penrose, Roger. “Republication of: Conformal treatment of infinity.” General Relativity and Gravitation 43 (2011): 901–922. DOI 10.1007/s10714-010-1110-5. Original: Relativity, Groups and Topology, edited by C. DeWitt and B. DeWitt, Gordon and Breach, 1964, pp. 565–584.",
    href: "https://doi.org/10.1007/s10714-010-1110-5",
    use: "Conformal compactification and the preservation of causal structure under rescaling. Not an endorsement of EVERT.",
    reuse: "Citation only. Springer republication. Not reproduced.",
  },
  {
    id: "penrose-ccc-book",
    citation:
      "Penrose, Roger. Cycles of Time: An Extraordinary New View of the Universe. London: The Bodley Head, 2010.",
    use: "The book-length statement of Conformal Cyclic Cosmology. Treated here as speculation, not as a result.",
    reuse: "Citation only. Not reproduced.",
  },
  {
    id: "penrose-aip",
    citation:
      "Penrose, Roger. “The basic ideas of conformal cyclic cosmology.” AIP Conference Proceedings 1446 (2012): 233–243. DOI 10.1063/1.4727997.",
    href: "https://doi.org/10.1063/1.4727997",
    use: "A short technical sketch of CCC by its author. Speculative cosmology.",
    reuse: "Citation only. Not reproduced.",
  },
  {
    id: "coleman-1977",
    citation:
      "Coleman, Sidney. “Fate of the false vacuum: Semiclassical theory.” Physical Review D 15 (1977): 2929–2936. DOI 10.1103/PhysRevD.15.2929. Erratum: Physical Review D 16 (1977): 1248.",
    href: "https://doi.org/10.1103/PhysRevD.15.2929",
    use: "Semiclassical decay of a false vacuum for a single scalar field. Field theory, not a planetary mechanism.",
    reuse: "Citation only. American Physical Society. Not reproduced.",
  },
  {
    id: "coleman-deluccia",
    citation:
      "Coleman, Sidney, and Frank De Luccia. “Gravitational effects on and of vacuum decay.” Physical Review D 21 (1980): 3305–3315. DOI 10.1103/PhysRevD.21.3305.",
    href: "https://doi.org/10.1103/PhysRevD.21.3305",
    use: "Gravity included in the semiclassical vacuum-decay analysis. Still not a license to evert a world.",
    reuse: "Citation only. Not reproduced.",
  },
  {
    id: "murchadha-1987",
    citation:
      "Ó Murchadha, Niall. “The bag of gold reopened.” Classical and Quantum Gravity 4 (1987): 1609. DOI 10.1088/0264-9381/4/6/019.",
    href: "https://doi.org/10.1088/0264-9381/4/6/019",
    use: "A checked source for Wheeler’s “bag-of-gold” language: conformal initial data whose factor passes through zero. R0 does not cite an unverified 1974 page number.",
    reuse: "Citation only. Not reproduced.",
  },
  {
    id: "mtw",
    citation: "Misner, Charles W., Kip S. Thorne, and John Archibald Wheeler. Gravitation. San Francisco: W. H. Freeman, 1973.",
    use: "Background geometrodynamics. Not used as a page-specific source for the bag-of-gold slogan.",
    reuse: "Citation only. Not reproduced.",
  },
  {
    id: "stefanov-uhlmann",
    citation:
      "Stefanov, Plamen, and Gunther Uhlmann. “Boundary rigidity and stability for generic simple metrics.” Journal of the American Mathematical Society 18 (2005): 975–1003. DOI 10.1090/S0894-0347-05-00494-7. arXiv:math/0408075.",
    href: "https://doi.org/10.1090/S0894-0347-05-00494-7",
    use: "The boundary-rigidity inverse problem: how much of a metric travel times on the boundary determine. An optical and seismic inverse problem, not a solved planetary eversion.",
    reuse: "Citation only. Not reproduced.",
  },
  {
    id: "godel-1949",
    citation:
      "Gödel, Kurt. “An Example of a New Type of Cosmological Solutions of Einstein’s Field Equations of Gravitation.” Reviews of Modern Physics 21 (1949): 447–450. DOI 10.1103/RevModPhys.21.447.",
    href: "https://doi.org/10.1103/RevModPhys.21.447",
    use: "A separate example of closed timelike curves. Not a consequence of sphere eversion or of conformal rescaling.",
    reuse: "Citation only. Not reproduced.",
  },
];
