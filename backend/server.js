const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const axios = require("axios");
const cheerio = require("cheerio");

const app = express();

app.use(cors());
app.use(express.json());

/* ================== MongoDB ================== */

mongoose.connect("mongodb://127.0.0.1:27017/gov-ai");

/* ================== Sessions ================== */

const sessionSchema = new mongoose.Schema({
  title: {
    type: String,
    default: "محادثة جديدة",
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Session = mongoose.model(
  "Session",
  sessionSchema
);

/* ================== Messages ================== */

const messageSchema = new mongoose.Schema({
  sessionId: String,

  message: String,

  response: String,

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Message = mongoose.model(
  "Message",
  messageSchema
);

/* ================== GOVERNMENT SOURCES ================== */

const sources = require("./data/sources");

/* ================== NORMALIZE ================== */

function normalize(text) {
  if (!text) return "";

  return String(text)
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^\w\s\u0600-\u06FF]/g, "")
    .trim();
}

/* ================== FIND SOURCE ================== */

function findRelevantSource(message) {
  const msg = normalize(message);

  let bestMatch = null;

  let bestScore = 0;

  for (const source of sources) {
    let score = 0;

    if (
      msg.includes(normalize(source.name))
    ) {
      score += 10;
    }

    for (const keyword of source.keywords) {
      if (
        msg.includes(normalize(keyword))
      ) {
        score += 5;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = source;
    }
  }

  return bestMatch;
}

/* ================== FETCH WEBSITE ================== */

async function fetchWebsiteContent(url) {
  try {
    const response = await axios.get(url, {
      timeout: 5000,

      headers: {
        "User-Agent":
          "Mozilla/5.0",
      },
    });

    const $ = cheerio.load(response.data);

    $("script").remove();
    $("style").remove();
    $("noscript").remove();

    const text = $("body")
      .text()
      .replace(/\s+/g, " ")
      .trim();

    return text.slice(0, 5000);
  } catch (err) {
    return "";
  }
}

/* ================== FORMAT ================== */

function formatAnswer(
  source,
  generatedAnswer
) {
  return `
الجهة:
- ${source.name}

المعلومات:
- ${generatedAnswer}

الرابط الرسمي:
- ${source.url}
  `.trim();
}

/* ================== ROOT ================== */

app.get("/", (req, res) => {
  res.send("Server is working ✅");
});

/* ================== CREATE SESSION ================== */

app.post("/session", async (req, res) => {
  const session =
    await Session.create({
      title: "محادثة جديدة",
    });

  res.json(session);
});

/* ================== GET SESSIONS ================== */

app.get("/sessions", async (req, res) => {
  const sessions =
    await Session.find().sort({
      createdAt: -1,
    });

  res.json(sessions);
});

/* ================== GET SESSION ================== */

app.get("/session/:id", async (req, res) => {
  const messages =
    await Message.find({
      sessionId: req.params.id,
    }).sort({
      createdAt: 1,
    });

  res.json(messages);
});

/* ================== CHAT ================== */

app.post("/chat", async (req, res) => {
  const { message, sessionId } =
    req.body;

  if (!message) {
    return res.json({
      answer: "اكتب سؤالك",
    });
  }

  try {
    /* ================== TITLE ================== */

    const session =
      await Session.findById(
        sessionId
      );

    if (
      session &&
      session.title ===
        "محادثة جديدة"
    ) {
      session.title =
        message.slice(0, 40);

      await session.save();
    }

    /* ================== FIND SOURCE ================== */

    const source =
      findRelevantSource(message);

    if (!source) {
      const answer = `
لم يتم العثور على جهة مناسبة.

يرجى توضيح:
- اسم المنصة
- أو اسم الخدمة المطلوبة
      `.trim();

      await Message.create({
        sessionId,
        message,
        response: answer,
      });

      return res.json({
        answer,
      });
    }

    /* ================== FETCH CONTENT ================== */

    const websiteContent =
      await fetchWebsiteContent(
        source.url
      );

    /* ================== AI ================== */

    const ollamaRes =
      await axios.post(
        "http://localhost:11434/api/generate",
        {
          model: "llama3.2:3b",

          prompt: `
أنت مساعد حكومي سعودي رسمي.

اعتمد فقط على المعلومات التالية المستخرجة من الموقع الحكومي الرسمي.

ممنوع اختراع معلومات.
ممنوع ذكر أي معلومة غير موجودة.
إذا لم تجد الإجابة قل:
"لم يتم العثور على معلومات دقيقة في الموقع الرسمي."

المحتوى:
${websiteContent}

سؤال المستخدم:
${message}

أجب بشكل مختصر ورسمي ومرتب.
          `,

          stream: false,

          options: {
            temperature: 0.1,
            num_predict: 120,
          },
        }
      );

    const aiText =
      ollamaRes.data.response?.trim() ||
      "لم يتم العثور على إجابة.";

    const answer = formatAnswer(
      source,
      aiText
    );

    /* ================== SAVE ================== */

    await Message.create({
      sessionId,
      message,
      response: answer,
    });

    /* ================== RESPONSE ================== */

    return res.json({
      answer,
    });
  } catch (err) {
    console.error(err);

    return res.json({
      answer:
        "حدث خطأ أثناء معالجة الطلب",
    });
  }
});

/* ================== START ================== */
//clear data
/*app.delete("/clear", async (req, res) => {
  await Message.deleteMany({});
  await Session.deleteMany({});


  res.json({
    message: "تم حذف جميع المحادثات",
  });
});
*/
app.listen(5000, () => {
  console.log(
    "Server running on http://localhost:5000"
  );
});