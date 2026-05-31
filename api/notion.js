const { Client } = require("@notionhq/client");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  const token = process.env.NOTION_TOKEN;
  if (!token) return res.status(500).json({ error: "no token" });

  const notion = new Client({ 
    auth: token,
    notionVersion: "2022-06-28"
  });

  const { action, database_id, page_id, properties, sorts } = req.body || {};

  try {
    if (action === "query") {
      const response = await notion.databases.query({
        database_id,
        sorts: sorts || [],
        page_size: 100,
      });
      return res.json({ results: response.results });
    }

    if (action === "update") {
      const props = buildProps(properties);
      await notion.pages.update({ page_id, properties: props });
      return res.json({ success: true });
    }

    if (action === "create") {
      const props = buildProps(properties, true);
      const page = await notion.pages.create({
        parent: { database_id },
        properties: props,
      });
      return res.json({ success: true, page_id: page.id });
    }

    if (action === "search") {
      const response = await notion.search({ query: "" });
      return res.json({ results: response.results });
    }

    return res.status(400).json({ error: "unknown action" });
  } catch (e) {
    console.error("Notion error:", e.message, e.code);
    return res.status(500).json({ error: e.message, code: e.code });
  }
};

function buildProps(properties, isCreate = false) {
  const props = {};
  const TITLE_KEYS = ["日期", "标题", "检验标题"];
  const SELECT_KEYS = ["阶段", "状态", "情绪", "检验类型", "复习优先级"];
  const MULTISELECT_KEYS = ["主题标签", "发布平台"];

  for (const [key, val] of Object.entries(properties || {})) {
    if (val === null || val === undefined) continue;
    if (TITLE_KEYS.includes(key)) {
      props[key] = { title: [{ text: { content: String(val) } }] };
    } else if (SELECT_KEYS.includes(key)) {
      if (val) props[key] = { select: { name: String(val) } };
    } else if (MULTISELECT_KEYS.includes(key)) {
      const arr = Array.isArray(val) ? val : [];
      props[key] = { multi_select: arr.map(n => ({ name: n })) };
    } else if (typeof val === "boolean") {
      props[key] = { checkbox: val };
    } else if (typeof val === "number") {
      props[key] = { number: val };
    } else if (typeof val === "string" && val.length > 0) {
      props[key] = { rich_text: [{ text: { content: val } }] };
    }
  }
  return props;
}
