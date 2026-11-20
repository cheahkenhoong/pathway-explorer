// Instagram reels from "Reels for Counsellor_Product Team.xlsx", matched to the Malaysian universities in
// pathway-data/universities.json. Campus Unboxing reels feed the Campus Tour in Course Details. The Degree Unboxing reels and
// student interviews ("Uni Spills") are kept here but not shown anywhere at the moment (My Student Life is images only). Hand-reviewed: the university for each sheet heading and the field
// ids for each degree reel. Rows marked PENDING EDIT in the sheet have no link yet and are left out; reels for institutions
// not in the app yet (e.g. First City UC, MAHSA, Manipal) are left out until those institutions are added.

export type ReelKind = 'campus' | 'degree' | 'interview' | 'internship';

export interface Reel {
  url: string;
  title: string;
  kind: ReelKind;
  year?: number;
  /** App field ids this reel is about (degree and interview reels). */
  fieldIds?: string[];
}

/** Reels per university id (the id in universities.json, without the "inst-" prefix). */
export const reelsByUniversity: Record<string, Reel[]> = {
  apu: [
    { url: "https://www.instagram.com/p/C2tdIPOPlq-/", title: "APU Campus Unboxing // Part 1", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/C2_eyujvBih/", title: "APU Campus Unboxing // Part 2", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/DVfRQcWimQH/", title: "Campus Unboxing: Best Eats", kind: 'campus', year: 2026 },
    { url: "https://www.instagram.com/p/DXdcAnAEqYe/", title: "APU Campus Hidden Gem", kind: 'campus', year: 2026 },
    { url: "https://www.instagram.com/p/DaCPCJGDA8C/", title: "Hidden Gem Part 2 [Dr.Ike - Video Game Mini Musuem]", kind: 'campus', year: 2026 },
    { url: "https://www.instagram.com/p/DHaC3wPPXRP/", title: "APU Degree Unboxing 1: Computer Science", kind: 'degree', year: 2025, fieldIds: ["compsci"] },
    { url: "https://www.instagram.com/p/DH7hFkUvQOO/", title: "APU Uni Spills P1 : Dr.Ike", kind: 'interview', year: 2025 },
    { url: "https://www.instagram.com/p/DLByjLnvUl6/", title: "APU Degree Unboxing 2 : Actuarial Science", kind: 'degree', year: 2025, fieldIds: ["actuarial"] },
    { url: "https://www.instagram.com/p/DPDSAHRknoY/", title: "APU - VFX Degree Unboxing", kind: 'degree', year: 2025, fieldIds: ["arts"] },
    { url: "https://www.instagram.com/p/DPiLfzZkpCd/", title: "Uni Spills VFX Student Interview", kind: 'interview', year: 2025, fieldIds: ["arts"] },
    { url: "https://www.instagram.com/p/DQGN47VktOj/", title: "Uni Spills - Actuarial Science Student Interview", kind: 'interview', year: 2025, fieldIds: ["actuarial"] },
  ],
  help: [
    { url: "https://www.instagram.com/p/DJIw8YRvH_c/", title: "HELP Campus Unboxing Part 1[CP]", kind: 'campus', year: 2025 },
    { url: "https://www.instagram.com/p/DJayiZixxWm/", title: "HELP Campus Unboxing Part 2[CP]", kind: 'campus', year: 2025 },
  ],
  heriot: [
    { url: "https://www.instagram.com/p/C750BQ4vzVm/", title: "Heriot-Watt Campus Unboxing", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/DIP7lnwv9k8/", title: "HWUM Degree Unboxing 1 : Mechanical Engineering", kind: 'degree', year: 2025, fieldIds: ["mech_eng"] },
    { url: "https://www.instagram.com/p/DIQHpnWvoou/", title: "Mechanical Engineering Student Interview", kind: 'interview', year: 2025, fieldIds: ["mech_eng"] },
    { url: "https://www.instagram.com/p/DJGMV-CvMSf/", title: "HWUM Degree Unboxing 2 : Chemical Engineering", kind: 'degree', year: 2025, fieldIds: ["engineering"] },
    { url: "https://www.instagram.com/p/DI2vmd8vWBe/", title: "HWUM Degree Unboxing 3 : Actuarial Science", kind: 'degree', year: 2025, fieldIds: ["actuarial"] },
    { url: "https://www.instagram.com/p/DPQKEWciduk/", title: "Actuarial Science Uni Spills", kind: 'interview', year: 2025, fieldIds: ["actuarial"] },
  ],
  imu: [
    { url: "https://www.instagram.com/p/C6NdMF3vVKz/", title: "IMU Campus Unboxing - Part 1", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/C6ffH11PDR-/", title: "IMU Campus Unboxing - Part 2", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/Dc2eoAThQ2n/", title: "IMU Unboxing Main Campus - New Look", kind: 'campus', year: 2026 },
    { url: "https://www.instagram.com/p/DKQ3MWaPcGl/", title: "IMU BBAHM Degree Unboxing", kind: 'degree', year: 2025, fieldIds: ["business"] },
    { url: "https://www.instagram.com/p/DKqnUk2vSOn/", title: "IMU Comms with Health Degree Unboxing", kind: 'degree', year: 2025, fieldIds: ["health"] },
    { url: "https://www.instagram.com/p/DMb6SIGRJ7o/", title: "Biovet Degree Unboxing", kind: 'degree', year: 2025, fieldIds: ["biomed"] },
    { url: "https://www.instagram.com/p/DNCiNH0xEU5/", title: "Biovet Student Interview", kind: 'interview', year: 2025, fieldIds: ["biomed"] },
    { url: "https://www.instagram.com/p/DNXNfcFRDz_/", title: "Digital Health Degree Unboxing", kind: 'degree', year: 2025, fieldIds: ["health"] },
    { url: "https://www.instagram.com/p/DN4m-lQ5P5y/", title: "Digital Health Interview", kind: 'interview', year: 2025, fieldIds: ["health"] },
    { url: "https://www.instagram.com/p/DOurmHBkiqP/", title: "BBAHM Student Interview", kind: 'interview', year: 2025, fieldIds: ["business"] },
    { url: "https://www.instagram.com/p/DO-IZl4Ehb4/", title: "Biovet Highlight + Lecturer CTA", kind: 'degree', year: 2025, fieldIds: ["biomed"] },
    { url: "https://www.instagram.com/p/DW8Zf-4Etz2/", title: "Degree Unboxing Food Science Innovation", kind: 'degree', year: 2026 },
    { url: "https://www.instagram.com/p/DYED9O2yzcm/", title: "IMU Degree Unboxing - Cosmetic Science", kind: 'degree', year: 2026, fieldIds: ["pharmacy"] },
    { url: "https://www.instagram.com/p/Da4Tr4OhzTE/", title: "IMU Degree Unboxing (Nutrition)", kind: 'degree', year: 2026, fieldIds: ["health"] },
    { url: "https://www.instagram.com/p/Ddahx8YhjPE/", title: "IMU Dentistry “Expectation vs. Reality\"", kind: 'degree', year: 2026, fieldIds: ["dentistry"] },
    { url: "https://www.instagram.com/p/Dd-k6d7xbdG/", title: "IMU Medicine “Expectation vs. Reality\"", kind: 'degree', year: 2026, fieldIds: ["medicine"] },
  ],
  mckl: [
    { url: "https://www.instagram.com/p/DFweXp4PJdk/", title: "MCKL - Campus Unboxing  [CP]", kind: 'campus', year: 2025 },
  ],
  monash: [
    { url: "https://www.instagram.com/p/C9lxhGVv4C6/", title: "Monash Campus Unboxing - Part 1", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/C93yiSTvKwk/", title: "Monash Campus Unboxing - Part 2", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/DGkBSGkPfTu/", title: "Monash Degree Unboxing : Food Science", kind: 'degree', year: 2025 },
    { url: "https://www.instagram.com/p/DG1_t_EPUvK/", title: "Monash Uni Spills P1 : Food Science", kind: 'interview', year: 2025 },
    { url: "https://www.instagram.com/p/DHH_4WovLuM/", title: "Monash Degree Unboxing : Biotech", kind: 'degree', year: 2025, fieldIds: ["biotech"] },
    { url: "https://www.instagram.com/p/DHXeDcovo9Y/", title: "Monash Uni Spills P2 : Biotech", kind: 'interview', year: 2025, fieldIds: ["biotech"] },
    { url: "https://www.instagram.com/p/DKOSMCBPzqA/", title: "Monash Pharmacy Degree Unboxing", kind: 'degree', year: 2025, fieldIds: ["pharmacy"] },
    { url: "https://www.instagram.com/p/DKgUN1_PChe/", title: "Monash Medicine Degree Unboxing", kind: 'degree', year: 2025, fieldIds: ["medicine"] },
    { url: "https://www.instagram.com/p/DKyVhFcRHxI/", title: "Monash Uni Spills P3: Medicine", kind: 'interview', year: 2025, fieldIds: ["medicine"] },
    { url: "https://www.instagram.com/p/DLEXWA8zcPJ/", title: "Monash Uni Spills P4: Pharmacy", kind: 'interview', year: 2025, fieldIds: ["pharmacy"] },
    { url: "https://www.instagram.com/p/DTjrCPckRCU/", title: "SASS Degree Unboxing [Digital Media & Communications]", kind: 'degree', year: 2026, fieldIds: ["arts"] },
    { url: "https://www.instagram.com/p/DT1skaFEiXL/", title: "SASS Degree Unboxing [Public Relations]", kind: 'degree', year: 2026, fieldIds: ["arts"] },
    { url: "https://www.instagram.com/p/DXgBMr5kgEU/", title: "Monash Degree Unboxing - Computer Science in AI", kind: 'degree', year: 2026, fieldIds: ["ai", "compsci"] },
    { url: "https://www.instagram.com/p/DYWFkLoyTlX/", title: "Monash Degree Unboxing - Robotic Engineering", kind: 'degree', year: 2026, fieldIds: ["engineering"] },
    { url: "https://www.instagram.com/p/DZwNiByoGpw/", title: "Degree Unboxing - Human Nutrition", kind: 'degree', year: 2026, fieldIds: ["health"] },
  ],
  raffles: [
    { url: "https://www.instagram.com/p/DZMKSnmRnJ8/", title: "Raffles Campus Unboxing", kind: 'campus', year: 2026 },
  ],
  reading: [
    { url: "https://www.instagram.com/p/DISsQFxPh_A/", title: "Reading Campus Unboxing [CP] Part 1", kind: 'campus', year: 2025 },
    { url: "https://www.instagram.com/p/DIktz83POrk/", title: "Reading Campus Unboxing [CP] Part 2", kind: 'campus', year: 2025 },
    { url: "https://www.instagram.com/p/DK06VLix7kP/", title: "Degree Unboxing 1 : Quantity Survey", kind: 'degree', year: 2025, fieldIds: ["qs"] },
    { url: "https://www.instagram.com/p/DMt75oaPSMD/", title: "Quantity Survey Student Interview", kind: 'interview', year: 2025, fieldIds: ["qs"] },
    { url: "https://www.instagram.com/p/DLG8EFgxcHR/", title: "Degree Unboxing 2 : Law", kind: 'degree', year: 2025, fieldIds: ["law"] },
    { url: "https://www.instagram.com/p/DMhD6mGv8_1/", title: "Law Student Interview", kind: 'interview', year: 2025, fieldIds: ["law"] },
    { url: "https://www.instagram.com/reel/DLWY1t3x-SR/", title: "Degree Unboxing 3 : Real Estate", kind: 'degree', year: 2025, fieldIds: ["qs"] },
    { url: "https://www.instagram.com/p/DM_9f1YxXOf/", title: "Real Estate Student Interview", kind: 'interview', year: 2025, fieldIds: ["qs"] },
    { url: "https://www.instagram.com/p/DLq_KWkRi7b/", title: "Degree Unboxing 4 : Accounting and Finance", kind: 'degree', year: 2025, fieldIds: ["accounting"] },
    { url: "https://www.instagram.com/p/DMPCWaAxmin/", title: "Degree Unboxing 5 : Psychology", kind: 'degree', year: 2025, fieldIds: ["psychology"] },
  ],
  segi: [
    { url: "https://www.instagram.com/p/C3mFkxlPryy/", title: "SEGi Campus Unboxing - Part 1", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/C34IEiRvgJN/", title: "SEGi Campus Unboxing - Part 2", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/DG4kiGqProX/", title: "SEGi Subang Campus Unboxing P1 [CP]", kind: 'campus', year: 2025 },
    { url: "https://www.instagram.com/p/DHupcKTvOzQ/", title: "SEGi Subang Campus Unboxing P2 [CP]", kind: 'campus', year: 2025 },
    { url: "https://www.instagram.com/p/DJ-2Hc-vOtr/", title: "Degree Unboxing 1 : Dentistry", kind: 'degree', year: 2025, fieldIds: ["dentistry"] },
    { url: "https://www.instagram.com/p/DKi5AXKPWH-/", title: "Degree Unboxing 2 : Dentistry", kind: 'degree', year: 2025, fieldIds: ["dentistry"] },
    { url: "https://www.instagram.com/p/DL32-_8xhXV/", title: "Degree Unboxing 2 : Medicine", kind: 'degree', year: 2025, fieldIds: ["medicine"] },
    { url: "https://www.instagram.com/p/DYTgwmoysN8/", title: "Bachelor of Music", kind: 'degree', year: 2026, fieldIds: ["arts"] },
    { url: "https://www.instagram.com/p/DY3j15rSsEq/", title: "SEGi Degree Unboxing - ECE", kind: 'degree', year: 2026, fieldIds: ["ece"] },
  ],
  sunway: [
    { url: "https://www.instagram.com/p/DWkyj2ukn9C/", title: "Campus Unboxing Part 1", kind: 'campus', year: 2026 },
    { url: "https://www.instagram.com/p/DXN_PB_kipG/", title: "Sunway Campus Unboxing Part 2", kind: 'campus', year: 2026 },
    { url: "https://www.instagram.com/p/DY6Iv7yS89J/", title: "Sunway Campus Unboxing Part 3", kind: 'campus', year: 2026 },
  ],
  swinburne: [
    { url: "https://www.instagram.com/p/C7nl75PvP0K/", title: "Swinburne Campus Unboxing Part 1", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/C8LpEyWvVPl/", title: "Swinburne Campus Unboxing Part 2 (Business)", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/C8dqpovvb0F/", title: "Swinburne Campus Unboxing Part 3", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/C9Bty_uAvbk/", title: "Swinburne Campus Unboxing Part 4", kind: 'campus', year: 2024 },
  ],
  um: [
    { url: "https://www.instagram.com/p/DOfO4YlEmat/", title: "UM - Campus Unboxing Part 1", kind: 'campus', year: 2025 },
    { url: "https://www.instagram.com/p/DPLAYzxEpun/", title: "UM - Campus Unboxing Part 2", kind: 'campus', year: 2025 },
    { url: "https://www.instagram.com/p/DPnVK79kgPR/", title: "UM - Campus Unboxing Part 3", kind: 'campus', year: 2025 },
    { url: "https://www.instagram.com/p/DbKVSZ4Bk-8/", title: "UM Law Degree Unboxing", kind: 'degree', year: 2026, fieldIds: ["law"] },
  ],
  unitar: [
    { url: "https://www.instagram.com/p/C5pbBIMvSAa/", title: "UNITAR Campus Unboxing", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/DHsEG5MTdHl/", title: "UNITAR Degree Unboxing 1: ECE [CP]", kind: 'degree', year: 2025, fieldIds: ["ece"] },
    { url: "https://www.instagram.com/reel/DIiI__mPfBQ/", title: "ECE Student Interview", kind: 'interview', year: 2025, fieldIds: ["ece"] },
    { url: "https://www.instagram.com/p/DI0Kd02PFP_/", title: "UNITAR Degree Unboxing 2: Business [CP]", kind: 'degree', year: 2025, fieldIds: ["business"] },
    { url: "https://www.instagram.com/p/DJYN21rPnVI/", title: "Business Student Interview", kind: 'interview', year: 2025, fieldIds: ["business"] },
  ],
  uniten: [
    { url: "https://www.instagram.com/p/C21LYVPvbs6/", title: "UNITEN Campus Unboxing", kind: 'campus', year: 2024 },
  ],
  xmum: [
    { url: "https://www.instagram.com/p/C1rJUPPP_ad/", title: "Xiamen Campus Unboxing // Part 1", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/C14AisJP5u5/", title: "Xiamen Campus Unboxing // Part 2", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/C2RIEElvqMe/", title: "Xiamen Campus Unboxing // Part 3", kind: 'campus', year: 2024 },
    { url: "https://www.instagram.com/p/DYBfKJUSzbh/", title: "XMUM Degree Unboxing - Marine Biotechnology", kind: 'degree', year: 2026, fieldIds: ["biotech"] },
    { url: "https://www.instagram.com/p/DZeLxK0SWKh/", title: "XMUM Degree Unboxing - New Energy Science and Engineering", kind: 'degree', year: 2026, fieldIds: ["engineering"] },
  ],
};
