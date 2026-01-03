import { useEffect, useMemo, useState } from "react";
import "@vibe/core/tokens";
import "./App.css";
import { supabase } from "./lib/supabase";
import { Modal, ModalContent } from "@vibe/core";
function flagEmoji(country) {
  if (!country) return "";
  const c = String(country).trim().toLowerCase();

  const map = {
    "united kingdom": "🇬🇧",
    "south africa": "🇿🇦",
    philippines: "🇵🇭",
    brazil: "🇧🇷",
    argentina: "🇦🇷",
    slovenia: "🇸🇮",
    italy: "🇮🇹",
    spain: "🇪🇸",
    ukraine: "🇺🇦",
    portugal: "🇵🇹",
    kenya: "🇰🇪",
    nigeria: "🇳🇬",
    pakistan: "🇵🇰",
  };

  return map[c] || "";
}

function titleCase(input) {
  const s = String(input || "").trim().toLowerCase();
  if (!s) return "";
  return s
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function formatTeamLabel(teamNameLower) {
  const base = titleCase(teamNameLower);
  if (!base) return "Operations Team";
  return `${base} Team`;
}

function formatJoined(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(undefined, { month: "long", year: "numeric" });
}

function formatTenure(value) {
  if (!value) return "—";
  const start = new Date(value);
  if (Number.isNaN(start.getTime())) return "—";

  const now = new Date();
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 0) months = 0;

  const years = Math.floor(months / 12);
  const remMonths = months % 12;

  const parts = [];
  if (years > 0) parts.push(`${years} year${years === 1 ? "" : "s"}`);
  if (remMonths > 0 || parts.length === 0) parts.push(`${remMonths} month${remMonths === 1 ? "" : "s"}`);

  return parts.join(" ");
}

function buildDiscordUrl(discordId) {
  if (!discordId) return "";
  return `https://discord.com/users/${String(discordId).trim()}`;
}

function buildRoleMap(rolesRows) {
  const map = new Map();
  for (const r of rolesRows || []) map.set(r.id, r);
  return map;
}

function buildTeamMap(teamsRows) {
  const map = new Map();
  for (const t of teamsRows || []) map.set(t.id, t);
  return map;
}

function App() {
  const [tab, setTab] = useState("Team"); // Team | Values | Data Form | About Roles

  const [members, setMembers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    async function loadAll() {
      setLoading(true);

      const [teamRes, rolesRes, teamsRes] = await Promise.all([
        supabase
          .from("team")
          .select(
            "id, full_name, work_email, country, joining_date, linkedin_link, discord_id, manager_id, left_date, role_id, about_me, photo_link"
          )
          .order("full_name", { ascending: true }),
        supabase.from("roles").select("id, name, team_id, about_role").order("name", { ascending: true }),
        supabase.from("teams").select("id, name, email").order("name", { ascending: true }),
      ]);

      if (teamRes.error) console.error("Supabase team error:", teamRes.error);
      if (rolesRes.error) console.error("Supabase roles error:", rolesRes.error);
      if (teamsRes.error) console.error("Supabase teams error:", teamsRes.error);

      setMembers(teamRes.data || []);
      setRoles(rolesRes.data || []);
      setTeams(teamsRes.data || []);
      setLoading(false);
    }

    loadAll();
  }, []);

  const roleById = useMemo(() => buildRoleMap(roles), [roles]);
  const teamById = useMemo(() => buildTeamMap(teams), [teams]);

  const activeMembers = useMemo(() => members.filter((m) => m.left_date == null), [members]);

  const membersEnriched = useMemo(() => {
    return activeMembers.map((m) => {
      const role = roleById.get(m.role_id) || null;
      const team = role?.team_id ? teamById.get(role.team_id) : null;

      return {
        ...m,
        role_name: role?.name || "",
        team_name: team?.name || "",
        about_role: role?.about_role || "",
      };
    });
  }, [activeMembers, roleById, teamById]);

  const groupedByTeam = useMemo(() => {
    const buckets = new Map();
    for (const m of membersEnriched) {
      const teamKey = m.team_name || "operations";
      if (!buckets.has(teamKey)) buckets.set(teamKey, []);
      buckets.get(teamKey).push(m);
    }

    // stable sorted teams
    const ordered = Array.from(buckets.entries()).sort(([a], [b]) => a.localeCompare(b));
    return ordered; // [ [teamNameLower, members[]], ... ]
  }, [membersEnriched]);

  const selectedManager = useMemo(() => {
    if (!selected?.manager_id) return null;
    return membersEnriched.find((p) => p.id === selected.manager_id) || null;
  }, [selected, membersEnriched]);

  const rolesForAbout = useMemo(() => {
    // join roles -> team name so we can display "Operations Team" etc on role cards
    return (roles || []).map((r) => {
      const t = teamById.get(r.team_id);
      return {
        ...r,
        team_name: t?.name || "",
      };
    });
  }, [roles, teamById]);

  const valuesData = useMemo(
    () => [
      {
        number: 1,
        title: "We give a shit",
        description:
          'We genuinely care about everything we do. We take real pride in our work and are addicted to collecting "wows" from clients. We sweat the details, think ahead, and move fast.',
        icon: "❤️",
      },
      {
        number: 2,
        title: "We take out the trash",
        description:
          "No task is beneath us, and no ego is above the work. If something needs doing, we do it — whether or not anyone notices. We work to move the team forward, not to collect personal credit.",
        icon: "🗑️",
      },
      {
        number: 3,
        title: "We never beat around the bush",
        description:
          "Clear communication is kindness. We're direct, open, and timely with each other — always honest, always respectful. No one should ever have to guess where a task stands.",
        icon: "💬",
      },
      {
        number: 4,
        title: "We take ownership",
        description:
          "We see a problem, we don't complain — we bring a proposed solution. We handle it to the best of our ability and close knowledge gaps ourselves before looping others in.",
        icon: "🎯",
      },
      {
        number: 5,
        title: "We go down the rabbit hole. Then keep going.",
        description:
          "We're relentlessly curious and constantly pushing to grow. \"That's how we've always done it\" is never an acceptable answer. We stay inspired, stay curious, and keep evolving.",
        icon: "🔭",
      },
    ],
    []
  );

  const styles = `
    @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap');

    :root{
      --grad: linear-gradient(90deg, #ec4899 0%, #a855f7 45%, #fb923c 100%);
      --bg: linear-gradient(135deg, #f9fafb 0%, #f5f3ff 45%, #fdf2f8 100%);
      --card: #ffffff;
      --muted: #6b7280;
      --text: #111827;
      --shadow: 0 10px 30px rgba(17,24,39,0.06);
      --shadow2: 0 6px 18px rgba(17,24,39,0.06);
      --radius: 18px;
    }

    .wrap{
      min-height: 100vh;
      background: var(--bg);
      font-family: Poppins, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif;
      color: var(--text);
    }

    .header{
      position: sticky;
      top: 0;
      z-index: 10;
      background: rgba(255,255,255,0.92);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid rgba(15,23,42,0.06);
      box-shadow: 0 1px 0 rgba(0,0,0,0.02);
    }

    .headerInner{
      max-width: 1200px;
      margin: 0 auto;
      padding: 14px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }

    .brand{
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .logoMark{
      width: 44px;
      height: 44px;
      border-radius: 14px;
      background: var(--grad);
      background-image: url("https://media.licdn.com/dms/image/v2/C4E0BAQGXPnEJnPThKA/company-logo_200_200/company-logo_200_200/0/1630573949734?e=2147483647&v=beta&t=g6AjxRSVfObIeq0hQ09K6Ewfnz1jLJGsKtVRimH9ruE");
      background-size: cover;
      background-position: center;
      box-shadow: var(--shadow2);
    }

    .brandText{
      display: grid;
      line-height: 1.1;
    }

    .brandText .sub{
      font-size: 15px;
      color: #111827;
      margin-top: 2px;
      font-weight: 800;
      letter-spacing: -0.01em;
    }

    .tabs{
      display: flex;
      gap: 10px;
      align-items: center;
    }

    .tabBtn{
      border: 1px solid rgba(15,23,42,0.06);
      background: #fff;
      color: #374151;
      padding: 10px 14px;
      border-radius: 999px;
      cursor: pointer;
      transition: transform 160ms ease, box-shadow 160ms ease;
      box-shadow: 0 2px 10px rgba(0,0,0,0.03);
      font-weight: 600;
      font-size: 13px;
      white-space: nowrap;
    }

    .tabBtn:hover{
      transform: translateY(-1px);
      box-shadow: 0 8px 18px rgba(0,0,0,0.06);
    }

    .tabBtnActive{
      background: var(--grad);
      color: #fff;
      border-color: transparent;
      box-shadow: 0 10px 24px rgba(168,85,247,0.18);
      transform: translateY(-1px);
    }

    .main{
      max-width: 1200px;
      margin: 0 auto;
      padding: 34px 18px 54px;
    }

    .hero{
      text-align: center;
      margin-bottom: 22px;
    }

    .hero h1{
      font-size: 44px;
      font-weight: 800;
      margin: 0 0 10px;
      letter-spacing: -0.02em;
      color: transparent;
      background: var(--grad);
      -webkit-background-clip: text;
      background-clip: text;
    }

    .hero p{
      margin: 0 auto;
      max-width: 760px;
      font-size: 16px;
      color: var(--muted);
      line-height: 1.5;
    }

    .teamBox{
      margin-top: 20px;
      border-radius: 22px;
      background: rgba(255,255,255,0.75);
      border: 1px solid rgba(15,23,42,0.06);
      box-shadow: var(--shadow);
      padding: 18px;
    }

    .teamHeader{
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }

    .teamHeader h2{
      margin: 0;
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.01em;
    }

    .teamHeader .small{
      color: var(--muted);
      font-size: 13px;
      white-space: nowrap;
    }

    .grid{
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    }

    .cardBtn{
      text-align: center;
      border: 1px solid rgba(15,23,42,0.06);
      border-radius: var(--radius);
      background: var(--card);
      padding: 16px;
      cursor: pointer;
      box-shadow: 0 10px 30px rgba(17,24,39,0.06);
      transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
      position: relative;
      overflow: hidden;
    }

    .cardBtn:hover{
      transform: translateY(-2px);
      box-shadow: 0 14px 34px rgba(17,24,39,0.10);
      border-color: rgba(168,85,247,0.18);
    }

    .cardName{
      font-weight: 800;
      font-size: 16px;
      line-height: 1.25;
      margin-top: 8px;
    }

    .cardRole{
      color: var(--muted);
      font-size: 13px;
      margin-top: 6px;
    }

    .cardBanner{
      height: 88px;
      background: var(--grad);
      margin: -16px -16px 46px;
      border-radius: 18px 18px 32px 32px;
      position: relative;
      overflow: visible;
    }

    .cardAvatarWrap{
      width: 96px;
      height: 96px;
      position: absolute;
      left: 50%;
      bottom: -48px;
      transform: translateX(-50%);
      border-radius: 50%;
      overflow: hidden;
      background: transparent;
      padding: 0;
      box-shadow: 0 10px 24px rgba(0,0,0,0.14);
    }

    .cardAvatarInner{
      width: 100%;
      height: 100%;
      border-radius: 50%;
      padding: 0;
      background: transparent;
      box-shadow: none;
    }

    .cardAvatar{
      width: 100%;
      height: 100%;
      border-radius: 50%;
      object-fit: cover;
      display: block;
      background: #f3f4f6;
    }

    .cardFlag{
      font-size: 34px;
      line-height: 1;
      margin-top: 2px;
      margin-bottom: 12px;
    }

    .link{
      color: #7c3aed;
      text-decoration: none;
      font-weight: 700;
    }
    .link:hover{
      text-decoration: underline;
    }

    .rolesBoard{
      display: flex;
      gap: 16px;
      flex-wrap: wrap;            /* makes 3 columns per row-ish depending on width */
      align-items: flex-start;
    }

    .rolesCol{
      flex: 1 1 320px;            /* column width; wraps naturally */
      max-width: 380px;
      background: rgba(255,255,255,0.75);
      border: 1px solid rgba(15,23,42,0.06);
      box-shadow: var(--shadow);
      border-radius: 22px;
      overflow: hidden;
    }

    .rolesColHeader{
      padding: 14px 16px;
      font-weight: 800;
      letter-spacing: -0.01em;
      background: linear-gradient(90deg, rgba(236,72,153,0.12), rgba(168,85,247,0.12), rgba(251,146,60,0.10));
      border-bottom: 1px solid rgba(15,23,42,0.06);
    }

    .rolesColBody{
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .roleCard{
      display: flex;
      gap: 12px;
      padding: 14px;
      border-radius: 18px;
      background:
        linear-gradient(#ffffff, #ffffff) padding-box,
        var(--grad) border-box;
      border: 2px solid transparent;
      box-shadow: 0 10px 22px rgba(17,24,39,0.06);
    }

    .roleEmoji{
      font-size: 34px;            /* same as flags */
      line-height: 1;
      margin-top: 2px;
      flex: 0 0 auto;
    }

    .roleText{
      min-width: 0;
    }

    .roleName{
      font-weight: 800;
      letter-spacing: -0.01em;
    }

    .roleAbout{
      margin-top: 6px;
      font-size: 13px;
      color: #4b5563;
      line-height: 1.4;
    }

    /* Modal mimic */
    .profileShell{
      border-radius: 24px;
      overflow: hidden;
      background: #fff;
      box-shadow: 0 20px 60px rgba(0,0,0,0.12);
    }

    .profileHeader{
      height: 180px;
      background: var(--grad);
      position: relative;
    }

    .profileAvatarWrap{
      position: absolute;
      bottom: -60px;
      left: 26px;
      width: 108px;
      height: 108px;
      border-radius: 50%;
      padding: 6px;
      background: var(--grad);
      background-size: 200% 200%;
      box-shadow: 0 12px 30px rgba(0,0,0,0.16);
    }

    .profileAvatar{
      width: 100%;
      height: 100%;
      border-radius: 50%;
      object-fit: cover;
      background: #f3f4f6;
      border: 4px solid #fff;
    }

    .profileBody{
      padding: 74px 22px 18px;
    }

    .profileName{
      font-size: 34px;
      font-weight: 800;
      margin: 0;
      letter-spacing: -0.02em;
    }

    .profileRole{
      margin-top: 6px;
      font-size: 22px;
      font-weight: 700;
      color: #ec4899;
      text-transform: none;
    }

    .profileBlurb{
      margin-top: 14px;
      color: #4b5563;
      font-size: 16px;
      line-height: 1.5;
    }

    .infoGrid{
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-top: 18px;
    }

    .infoItem{
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 12px;
      border-radius: 14px;
      background: #f8fafc;
      border: 1px solid rgba(15,23,42,0.06);
      min-height: 70px;
    }

    .iconBox{
      width: 44px;
      height: 44px;
      border-radius: 14px;
      display: grid;
      place-items: center;
      font-weight: 800;
      color: #7c3aed;
      background: rgba(168,85,247,0.14);
      flex: 0 0 auto;
    }

    .infoLabel{
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 2px;
    }

    .infoValue{
      font-size: 14px;
      font-weight: 700;
      color: #111827;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 240px;
    }

    .orgPlaceholder{
      border: 1px dashed rgba(15,23,42,0.22);
      border-radius: 20px;
      background: rgba(255,255,255,0.7);
      padding: 30px;
      text-align: center;
      color: var(--muted);
      box-shadow: var(--shadow);
    }

    .valuesWrap{
      max-width: 1000px;
      margin: 0 auto;
      display: grid;
      gap: 16px;
    }

    .valuesHeader{
      text-align: center;
      margin-bottom: 10px;
    }

    .valuesHeader h2{
      margin: 0 0 8px;
      font-size: 34px;
      font-weight: 800;
      color: #d93b8e;
      letter-spacing: -0.01em;
    }

    .valuesHeader p{
      margin: 0 auto;
      max-width: 680px;
      color: #4b5563;
      line-height: 1.5;
    }

    .valueCard{
      position: relative;
      border-radius: 18px;
      padding: 16px 18px;
      background: linear-gradient(135deg, rgba(244,108,123,0.12), rgba(214,60,146,0.08));
      box-shadow: 0 12px 24px rgba(0,0,0,0.08);
      border: 1px solid rgba(0,0,0,0.04);
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 12px;
      align-items: center;
    }

    .valueIcon{
      position: relative;
      display: grid;
      place-items: center;
      width: 54px;
      height: 54px;
      border-radius: 16px;
      background: #fff;
      box-shadow: 0 8px 18px rgba(0,0,0,0.08);
      font-size: 20px;
      color: #d93b8e;
    }

    .valueIcon .valueBadge{
      position: absolute;
      top: -8px;
      right: -8px;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: var(--grad);
      color: #fff;
      display: grid;
      place-items: center;
      font-weight: 800;
      font-size: 12px;
      box-shadow: 0 6px 14px rgba(0,0,0,0.12);
      border: 1px solid rgba(0,0,0,0.08);
    }

    .valueContent{
      display: grid;
      gap: 6px;
    }

    .valueTitle{
      font-weight: 800;
      font-size: 18px;
      margin: 0;
      color: transparent;
      background: var(--grad);
      -webkit-background-clip: text;
      background-clip: text;
    }

    .valueDesc{
      margin: 0;
      color: #4b5563;
      line-height: 1.6;
      font-size: 15px;
    }

    .valuesCta{
      margin-top: 6px;
      border-radius: 18px;
      padding: 18px;
      background: linear-gradient(90deg, #e6457a, #d43c92, #be3692);
      color: #fff;
      text-align: center;
      box-shadow: 0 18px 36px rgba(0,0,0,0.12);
    }

    .valuesCta h3{
      margin: 0 0 8px;
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.01em;
    }

    .valuesCta p{
      margin: 0;
      line-height: 1.5;
    }

    @media (max-width: 640px){
      .hero h1{ font-size: 36px; }
      .infoGrid{ grid-template-columns: 1fr; }
      .profileName{ font-size: 28px; }
      .infoValue{ max-width: 180px; }
    }
  `;

  return (
    <div className="wrap">
      <style>{styles}</style>

      <div className="header">
        <div className="headerInner">
          <div className="brand">
            <div className="logoMark" />
            <div className="brandText">
              <div className="sub">Team Directory</div>
            </div>
          </div>

          <div className="tabs">
            <button className={`tabBtn ${tab === "Team" ? "tabBtnActive" : ""}`} onClick={() => setTab("Team")}>
              Team
            </button>
            <button className={`tabBtn ${tab === "Values" ? "tabBtnActive" : ""}`} onClick={() => setTab("Values")}>
              Values
            </button>
            <button className={`tabBtn ${tab === "Data Form" ? "tabBtnActive" : ""}`} onClick={() => setTab("Data Form")}>
              Data Form
            </button>
            <button className={`tabBtn ${tab === "About Roles" ? "tabBtnActive" : ""}`} onClick={() => setTab("About Roles")}>
              About Roles
            </button>
          </div>
        </div>
      </div>

      <div className="main">
        <div className="hero">
          {tab === "About Roles" ? (
            <>
              <h1>Get to know our roles better</h1>
              <p>
                We believe in full transparency when it comes to the roles in our team. If you’d like to recommend someone
                for any of these positions, simply fill out{" "}
                <a className="link" href="https://wkf.ms/3A1gD9p" target="_blank" rel="noreferrer">
                  this form
                </a>{" "}
                and our recruiter will take it from there. P.S. For every referral we hire, you’ll receive a $100 bonus 💸
              </p>
            </>
          ) : tab === "Values" ? (
            <>
              <h1>Our Core Values</h1>
              <p>These aren't just words on a wall—they guide everything we do at House of Marketers.</p>
            </>
          ) : (
            <>
              <h1>Meet Our Amazing Team</h1>
              <p>
                A global team of talented marketers, creatives, and strategists working together to deliver exceptional results
              </p>
            </>
          )}
        </div>

        {loading ? (
          <div className="orgPlaceholder">Loading…</div>
        ) : tab === "Values" ? (
          <div className="valuesWrap">
            {valuesData.map((v) => (
              <div key={v.number} className="valueCard">
                <div className="valueIcon">
                  <span className="valueIconEmoji">{v.icon}</span>
                  <span className="valueBadge">{v.number}</span>
                </div>
                <div className="valueContent">
                  <div className="valueTitle">{v.title}</div>
                  <p className="valueDesc">{v.description}</p>
                </div>
              </div>
            ))}

            <div className="valuesCta">
              <h3>Live these values every day? 🚀</h3>
              <p>These core values are the foundation of our culture and the secret sauce behind our success.</p>
            </div>
          </div>
        ) : tab === "Data Form" ? (
          <div className="orgPlaceholder">Data form coming soon</div>
        ) : tab === "About Roles" ? (
          <>
            {(() => {
              // group roles by team
              const map = new Map();
              for (const r of rolesForAbout) {
                const k = r.team_name || "operations";
                if (!map.has(k)) map.set(k, []);
                map.get(k).push(r);
              }

              const grouped = Array.from(map.entries())
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([teamNameLower, list]) => [
                  teamNameLower,
                  list.slice().sort((x, y) => String(x.name || "").localeCompare(String(y.name || ""))),
                ]);

              // fun emoji pool (same size as flags)
              const emojiPool = ["📘","🧠","🎯","🚀","🧩","🛠️","📈","💬","🤝","🧪","🗂️","🧭","🧑‍💻","🎬","🧲","🧾","🧑‍🚒","🗣️","🧼","⚡️"];

              function roleEmoji(roleName) {
                const s = String(roleName || "").toLowerCase();
                let hash = 0;
                for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
                return emojiPool[hash % emojiPool.length];
              }

              return (
                <div className="rolesBoard">
                  {grouped.map(([teamNameLower, list]) => (
                    <div key={teamNameLower} className="rolesCol">
                      <div className="rolesColHeader">
                        {formatTeamLabel(teamNameLower)}
                      </div>

                      <div className="rolesColBody">
                        {list.map((r) => (
                          <div key={r.id} className="roleCard">
                            <div className="roleEmoji">{roleEmoji(r.name)}</div>

                            <div className="roleText">
                              <div className="roleName">{titleCase(r.name)}</div>
                              <div className="roleAbout">
                                {r.about_role ? String(r.about_role) : "—"}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </>
        ) : (
          <>
            {groupedByTeam.map(([teamNameLower, teamMembers]) => (
              <div key={teamNameLower} className="teamBox">
                <div className="teamHeader">
                  <h2>{formatTeamLabel(teamNameLower)}</h2>
                  <div className="small">{teamMembers.length} members</div>
                </div>

                <div className="grid">
                  {teamMembers.map((p) => {
                    const avatar = p.photo_link ? String(p.photo_link) : "";
                    return (
                      <button
                        key={p.id}
                        className="cardBtn"
                        onClick={() => {
                          setSelected(p);
                          setModalOpen(true);
                        }}
                      >
                        <div className="cardBanner">
                          {avatar ? (
                            <div className="cardAvatarWrap">
                              <div className="cardAvatarInner">
                                <img src={avatar} alt={p.full_name} className="cardAvatar" />
                              </div>
                            </div>
                          ) : null}
                        </div>
                        <div className="cardFlag">{flagEmoji(p.country) || "—"}</div>
                        <div className="cardName">{p.full_name}</div>
                        <div className="cardRole">{titleCase(p.role_name) || "—"}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        )}

        <Modal
          show={modalOpen}
          onClose={() => setModalOpen(false)}
          title=" "
          width={760}
        >
          <ModalContent>
            {!selected ? null : (
              <div className="profileShell">
                <div className="profileHeader">
                  {selected.photo_link ? (
                    <div className="profileAvatarWrap">
                      <img src={selected.photo_link} alt={selected.full_name} className="profileAvatar" />
                    </div>
                  ) : null}
                </div>
                <div className="profileBody">
                  <h2 className="profileName">{selected.full_name}</h2>
                  <div className="profileRole">{titleCase(selected.role_name) || "—"}</div>

                  <div className="profileBlurb">
                    {selected.about_me ? String(selected.about_me) : "—"}
                  </div>

                  <div className="infoGrid">
                    <div className="infoItem">
                      <div className="iconBox">✉️</div>
                      <div>
                        <div className="infoLabel">Email</div>
                        <div className="infoValue">
                          {selected.work_email ? (
                            <a className="link" href={`mailto:${selected.work_email}`}>
                              {selected.work_email}
                            </a>
                          ) : (
                            "—"
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="infoItem">
                      <div className="iconBox">in</div>
                      <div>
                        <div className="infoLabel">LinkedIn</div>
                        <div className="infoValue">
                          {selected.linkedin_link ? (
                            <a className="link" href={selected.linkedin_link} target="_blank" rel="noreferrer">
                              View profile
                            </a>
                          ) : (
                            "—"
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="infoItem">
                      <div className="iconBox">📍</div>
                      <div>
                        <div className="infoLabel">Location</div>
                        <div className="infoValue">{titleCase(selected.country) || "—"}</div>
                      </div>
                    </div>

                    <div className="infoItem">
                      <div className="iconBox">📅</div>
                      <div>
                        <div className="infoLabel">Time Engaged in HoM</div>
                        <div className="infoValue">{formatTenure(selected.joining_date)}</div>
                      </div>
                    </div>

                    <div className="infoItem">
                      <div className="iconBox">👾</div>
                      <div>
                        <div className="infoLabel">Discord</div>
                        <div className="infoValue">
                          {selected.discord_id ? (
                            <a className="link" href={buildDiscordUrl(selected.discord_id)} target="_blank" rel="noreferrer">
                              {buildDiscordUrl(selected.discord_id)}
                            </a>
                          ) : (
                            "—"
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="infoItem">
                      <div className="iconBox">↗</div>
                      <div>
                        <div className="infoLabel">Manager</div>
                        <div className="infoValue">
                          {selectedManager ? (
                            <a
                              className="link"
                              href="#"
                              onClick={(e) => {
                                e.preventDefault();
                                setSelected(selectedManager);
                              }}
                            >
                              {selectedManager.full_name}
                            </a>
                          ) : (
                            "—"
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: 18, display: "flex", justifyContent: "flex-end" }}>
                    <button
                      onClick={() => setModalOpen(false)}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "#6b7280",
                        fontWeight: 700,
                        cursor: "pointer",
                        padding: "10px 12px",
                      }}
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}
          </ModalContent>
        </Modal>
      </div>
    </div>
  );
}

export default App;
