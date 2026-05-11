import { useState, useEffect, useRef } from "react";
import {
  SendHorizontal,
  Mic,
  Plus,
  MessageSquare,
} from "lucide-react";

import logo from "./assets/saudi-logo.png";
import logo2 from "./assets/AWN.png";


export default function App() {
  const [messages, setMessages] = useState([
    {
      role: "bot",
      text: "حيّاك الله في عون 👋\n.. أنا هنا لمساعدتك في فهم وإنجاز خدماتك الحكومية بكل سهولة.\n كيف أخدمك؟",
    },
  ]);

  const [sessions, setSessions] = useState([]);

  const [currentSession, setCurrentSession] =
    useState(null);

  const [input, setInput] = useState("");

  const [isTyping, setIsTyping] =
    useState(false);

  const [isListening, setIsListening] =
    useState(false);

  const messagesEndRef = useRef(null);

  const recognitionRef = useRef(null);

  /* ================= Scroll ================= */

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, isTyping]);

  /* ================= Speech ================= */

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition =
        new SpeechRecognition();

      recognition.lang = "ar-SA";

      recognition.onresult = (e) => {
        setInput(
          e.results?.[0]?.[0]?.transcript || ""
        );
      };

      recognition.onend = () =>
        setIsListening(false);

      recognitionRef.current = recognition;
    }

    loadSessions();
  }, []);

  /* ================= Load Sessions ================= */

  const loadSessions = async () => {
    try {
      const res = await fetch(
        "http://localhost:5000/sessions"
      );

      const data = await res.json();

      if (Array.isArray(data)) {
        setSessions(data);

        if (data.length > 0 && !currentSession) {
          loadSession(data[0]._id);
        }
      }
    } catch {
      setSessions([]);
    }
  };

  /* ================= Voice ================= */

  const startListening = () => {
    if (!recognitionRef.current) return;

    setIsListening(true);

    recognitionRef.current.start();
  };

  /* ================= Format ================= */

  const formatText = (text) => {
    if (!text) return null;

    return String(text)
      .split("\n")
      .map((line, i) => (
        <p
          key={i}
          className="mb-2 leading-8 text-right"
        >
          {line}
        </p>
      ));
  };

  /* ================= Create Session ================= */

  const createSession = async () => {
    try {
      const res = await fetch(
        "http://localhost:5000/session",
        {
          method: "POST",
        }
      );

      const data = await res.json();

      setCurrentSession(data._id);

      setMessages([
        {
          role: "bot",
      text: "حيّاك الله في عون 👋\n.. أنا هنا لمساعدتك في فهم وإنجاز\n خدماتك الحكومية بكل سهولة. كيف أخدمك؟",
        },
      ]);

      loadSessions();

      return data._id;
    } catch {
      return null;
    }
  };

  /* ================= Load Session ================= */

 const loadSession = async (id) => {
  try {
    setCurrentSession(id);

    const res = await fetch(
      `http://localhost:5000/session/${id}`
    );

    const data = await res.json();

    // لو الجلسة فاضية
    if (!Array.isArray(data) || data.length === 0) {
      setMessages([
        {
          role: "bot",
      text: "حيّاك الله في عون 👋\n أنا هنا لمساعدتك في فهم وإنجاز\n خدماتك الحكومية بكل سهولة.\n كيف أخدمك؟",
        },
      ]);

      return;
    }

    const formatted = data.flatMap((m) => [
      {
        role: "user",
        text: m.message,
      },
      {
        role: "bot",
        text: m.response,
      },
    ]);

    setMessages(formatted);

  } catch {}
};

  /* ================= New Chat ================= */

  const newChat = async () => {
    await createSession();
  };

  /* ================= clear data ================= */

/*const clearChats = async () => {
  const confirmDelete = window.confirm(
    "⚠️ هل أنت متأكد أنك تريد حذف جميع المحادثات نهائيًا؟ لا يمكن التراجع عن هذا القرار."
  );

  if (!confirmDelete) return;

  try {
    await fetch("http://localhost:5000/clear", {
      method: "DELETE",
    });

    setSessions([]);
    setMessages([
      {
        role: "bot",
        text: "تم حذف جميع المحادثات 👋 ابدأ محادثة جديدة",
      },
    ]);

    setCurrentSession(null);
  } catch (err) {
    alert("حدث خطأ أثناء حذف البيانات");
  }
};*/
/* ================= Send ================= */
  const sendMessage = async () => {
    if (!input.trim()) return;

    let sessionId = currentSession;

    if (!sessionId) {
      sessionId = await createSession();
    }

    const userText = input;

    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        text: userText,
      },
    ]);

    setInput("");

    setIsTyping(true);

    try {
      const res = await fetch(
        "http://localhost:5000/chat",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            message: userText,
            sessionId,
          }),
        }
      );

      const data = await res.json();

      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          text:
            data?.answer ||
            "لا يوجد رد",
        },
      ]);

      loadSessions();
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          text:
            "⚠️ حدث خطأ أثناء الاتصال بالخادم",
        },
      ]);
    }

    setIsTyping(false);
  };

  /* ================= Enter ================= */

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      sendMessage();
    }
  };

  return (
    <div
      className="flex h-screen w-full bg-white overflow-hidden"
      dir="rtl"
    >
      {/* ================= Sidebar ================= */}

     <aside className="w-72 border-l border-gray-200 flex flex-col bg-[#fafafa] h-full">
  {/* Logo Section */}
  <div className="flex flex-col items-center justify-center p-5 border-b border-gray-200">
    <div className="flex items-center gap-3 mb-2">
      <img
        src={logo}
        className="w-10 h-10 object-contain"
        alt="Logo"
      />
      <img
        src={logo2}
        className="w-10 h-10 object-contain"
        alt="Logo 2"
      />
    </div>
   <div className="text-center">
  <h3 className="text-[11px] font-semibold text-gray-700 leading-normal tracking-wide">
    مرجعك الرقمي لمعاملاتك الحكومية
  </h3>
</div>
  </div>

  {/* New Chat Button */}
  <div className="p-4">
 {/* 
   <button
  onClick={clearChats}
  className="w-full mt-2 bg-red-600 hover:bg-red-700 text-white px-4 py-3 rounded-xl transition shadow-sm"
>
  حذف كل المحادثات
</button>*/}
    <button
      onClick={newChat}
      className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-3 rounded-xl transition shadow-sm"
    >
      <Plus size={18} />
      دردشة جديدة
    </button>
  </div>

  {/* Sessions List */}
  <div className="flex-1 overflow-y-auto px-3 pb-4">
    <p className="text-xs text-gray-400 px-2 mb-3">
      المحادثات السابقة
    </p>

    {sessions.map((chat, i) => (
      <div
        key={i}
        onClick={() => loadSession(chat._id)}
        className={`flex items-center gap-2 p-3 rounded-xl cursor-pointer mb-1 transition ${
          currentSession === chat._id
            ? "bg-green-100 text-green-700"
            : "hover:bg-gray-100 text-gray-600"
        }`}
      >
        <MessageSquare
          size={16}
          className={currentSession === chat._id ? "text-green-600" : "text-gray-400"}
        />
        <p className="text-sm truncate">
          {chat?.title || "محادثة جديدة"}
        </p>
      </div>
    ))}
  </div>
</aside>

      {/* ================= Main ================= */}

      <main className="flex-1 flex flex-col h-full bg-white">
        {/* Header */}

        <header className="h-16 border-b flex items-center px-8">
          <span className="text-green-600 text-sm font-semibold">
            متصل الآن
          </span>
        </header>

        {/* Messages */}

        <div className="flex-1 overflow-y-auto px-6 md:px-20 py-8 space-y-6">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${
                msg.role === "user"
                  ? "justify-start"
                  : "justify-end"
              }`}
            >
              <div
                className={`max-w-[80%] px-5 py-3 rounded-2xl whitespace-pre-line ${
                  msg.role === "user"
                    ? "bg-green-600 text-white rounded-tr-none"
                    : "bg-white border text-gray-800 rounded-tl-none"
                }`}
              >
                {formatText(msg?.text)}
              </div>
            </div>
          ))}

          {/* Typing */}

          {isTyping && (
            <div className="text-gray-400 animate-pulse text-right">
              جاري المعالجة...
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}

        <footer className="p-6 border-t">
          <div className="flex items-center gap-3 bg-gray-50 border rounded-2xl px-4 py-2">
            {/* Voice */}

            <button
              onClick={startListening}
              className="transition"
            >
              <Mic
                className={
                  isListening
                    ? "text-red-500"
                    : "text-gray-600"
                }
              />
            </button>

            {/* Input */}

            <input
              value={input}
              onChange={(e) =>
                setInput(e.target.value)
              }
              onKeyDown={handleKeyDown}
              className="flex-1 bg-transparent outline-none text-right"
              placeholder="كيف يمكنني مساعدتك؟"
            />

            {/* Send */}

            <button
              onClick={sendMessage}
              className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-xl transition"
            >
              <SendHorizontal size={18} className="-scale-x-100 text-[var(--accent)]"/>
            </button>
          </div>
          
        </footer>
        <footer class="mt-auto p-6  w-full">
  <p class="text-xs text-gray-500 text-center tracking-wide">
   قد يقدم الذكاء الاصطناعي إجابات غير دقيقة؛ يرجى مراجعة المعلومات الهامة.
  </p>
</footer>
      </main>
    </div>
  );
}