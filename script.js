const pages = {
  login: document.getElementById("loginPage"),
  dashboard: document.getElementById("dashboardPage"),
  candidate: document.getElementById("candidatePage"),
  confirm: document.getElementById("confirmPage"),
  success: document.getElementById("successPage"),
  admin: document.getElementById("adminPage"),
};

let walletAddress = "";
let selectedSenat = null;
let selectedDpm = null;
let lastTxHash = localStorage.getItem("lastTxHash") || "";
let currentUser = JSON.parse(localStorage.getItem("currentUser") || "null");
let isAdminWallet = false;

// GANTI DENGAN CONTRACT ADDRESS TERBARU DARI REMIX JIKA DEPLOY ULANG
const contractAddress = "0xc9a77b9b09c69eb3f2CC5954935138d45dCCD8Ff";

const contractABI = [
  "function admin() view returns (address)",
  "function votingOpen() view returns (bool)",
  "function registeredVoters(address) view returns (bool)",
  "function hasVoted(address) view returns (bool)",
  "function senatCandidateCount() view returns (uint256)",
  "function dpmCandidateCount() view returns (uint256)",
  "function totalVotes() view returns (uint256)",
  "function vote(uint256 _senatId, uint256 _dpmId)",
  "function getSenatCandidate(uint256 _candidateId) view returns (uint256 id, string name, string vision, uint8 category, uint256 voteCount)",
  "function getDpmCandidate(uint256 _candidateId) view returns (uint256 id, string name, string vision, uint8 category, uint256 voteCount)",
  "function getVoterStatus(address _voter) view returns (bool isRegistered, bool alreadyVoted)",

  // Fungsi admin. Samakan dengan nama fungsi di Solidity kamu.
  "function registerVoter(address _voter)",
  "function openVoting()",
  "function closeVoting()",
  "function addSenatCandidate(string _name, string _vision)",
  "function addDpmCandidate(string _name, string _vision)"
];

const demoUsers = {
  "2105123456": { name: "Andi Saputra", nim: "2105123456", role: "voter" },
  "2105123457": { name: "Melia Putri", nim: "2105123457", role: "voter" },
  "2105123458": { name: "Bima Pratama", nim: "2105123458", role: "voter" },
  "admin": { name: "Admin Panitia", nim: "ADMIN", role: "admin" },
  "admin@ft.ac.id": { name: "Admin Panitia", nim: "ADMIN", role: "admin" }
};

let senatCandidates = [];
let dpmCandidates = [];

const fallbackSenatCandidates = [
  {
    id: 1,
    name: "Bima Pratama",
    vision: "Meningkatkan aspirasi dan kolaborasi mahasiswa Fakultas Teknik.",
    voteCount: 0,
    emoji: "👨🏻"
  },
  {
    id: 2,
    name: "Raka Wijaya",
    vision: "Membangun Senat yang aktif, transparan, dan responsif.",
    voteCount: 0,
    emoji: "👨🏽"
  },
  {
    id: 3,
    name: "Dimas Arya",
    vision: "Menguatkan komunikasi antar mahasiswa dan organisasi fakultas.",
    voteCount: 0,
    emoji: "👨🏻‍💼"
  },
];

const fallbackDpmCandidates = [
  {
    id: 1,
    name: "Nadia Putri",
    vision: "Mengawal aspirasi mahasiswa secara terbuka dan bertanggung jawab.",
    voteCount: 0,
    emoji: "👩🏻"
  },
  {
    id: 2,
    name: "Sinta Amelia",
    vision: "Meningkatkan fungsi pengawasan dan partisipasi mahasiswa.",
    voteCount: 0,
    emoji: "👩🏽"
  },
  {
    id: 3,
    name: "Aulia Rahma",
    vision: "Mewujudkan DPM yang komunikatif dan transparan.",
    voteCount: 0,
    emoji: "👩🏻‍💼"
  },
];

const senatEmoji = ["👨🏻", "👨🏽", "👨🏻‍💼", "👤"];
const dpmEmoji = ["👩🏻", "👩🏽", "👩🏻‍💼", "👤"];

function showPage(pageName) {
  Object.values(pages).forEach((page) => page.classList.remove("active"));
  pages[pageName].classList.add("active");
}

function shortenAddress(address) {
  if (!address) return "Wallet belum terhubung";
  return address.slice(0, 6) + "..." + address.slice(-4);
}

function setCurrentUser(user) {
  currentUser = user;
  localStorage.setItem("currentUser", JSON.stringify(user));
  updateUserUI();
}

function getInitials(name) {
  if (!name) return "FT";

  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function updateUserUI() {
  const user = currentUser || {
    name: "Mahasiswa FT",
    nim: "-",
    role: "voter"
  };

  const studentName = document.getElementById("studentName");
  const studentNim = document.getElementById("studentNim");
  const candidateAvatar = document.getElementById("candidateAvatar");
  const adminName = document.getElementById("adminName");

  if (studentName) studentName.innerText = user.name;
  if (studentNim) studentNim.innerText = user.nim === "-" ? "NIM -" : "NIM " + user.nim;
  if (candidateAvatar) candidateAvatar.innerText = getInitials(user.name);
  if (adminName) adminName.innerText = user.role === "admin" ? user.name : "Admin Panitia";
}

function updateWalletUI() {
  const walletStatus = document.getElementById("walletStatus");
  const topConnectBtn = document.getElementById("topConnectBtn");
  const adminWalletStatus = document.getElementById("adminWalletStatus");
  const adminConnectBtn = document.getElementById("adminConnectBtn");

  const label = shortenAddress(walletAddress);

  if (walletStatus) walletStatus.innerText = label;
  if (adminWalletStatus) adminWalletStatus.innerText = label;

  if (topConnectBtn) topConnectBtn.innerText = walletAddress ? "Wallet Aktif ✅" : "Connect";
  if (adminConnectBtn) adminConnectBtn.innerText = walletAddress ? "Wallet Aktif ✅" : "Connect";
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerText = value;
}

async function switchToSepolia() {
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0xaa36a7" }],
    });
  } catch (switchError) {
    if (switchError.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: "0xaa36a7",
            chainName: "Sepolia",
            nativeCurrency: {
              name: "SepoliaETH",
              symbol: "ETH",
              decimals: 18
            },
            rpcUrls: ["https://rpc.sepolia.org"],
            blockExplorerUrls: ["https://sepolia.etherscan.io"]
          }
        ]
      });
    } else {
      throw switchError;
    }
  }
}

// BAGIAN INI YANG DIPERBAIKI:
// setiap klik Connect, MetaMask akan dipaksa minta pilih account ulang.
async function connectWallet() {
  try {
    if (!window.ethereum) {
      alert("MetaMask belum terpasang.");
      return false;
    }

    await switchToSepolia();

    try {
      await window.ethereum.request({
        method: "wallet_requestPermissions",
        params: [{ eth_accounts: {} }],
      });
    } catch (permissionError) {
      console.warn("Pemilihan akun dibatalkan atau permission tidak diberikan:", permissionError);
    }

    const accounts = await window.ethereum.request({
      method: "eth_requestAccounts",
    });

    walletAddress = accounts[0] || "";

    updateWalletUI();
    await checkAdminAccess();
    await loadDashboardStatus();

    if (pages.admin.classList.contains("active")) {
      await loadAdminDashboard();
    }

    return true;
  } catch (error) {
    console.error(error);
    alert("Gagal menghubungkan MetaMask.");
    return false;
  }
}

async function getContract() {
  if (!window.ethereum) {
    alert("MetaMask belum terpasang.");
    return null;
  }

  const provider = new ethers.BrowserProvider(window.ethereum);
  const network = await provider.getNetwork();

  if (network.chainId.toString() !== "11155111") {
    alert("MetaMask belum berada di jaringan Sepolia.");
    return null;
  }

  const signer = await provider.getSigner();
  return new ethers.Contract(contractAddress, contractABI, signer);
}

async function checkAdminAccess() {
  isAdminWallet = false;

  if (!walletAddress) {
    updateAdminBadge(false);
    return false;
  }

  try {
    const contract = await getContract();
    if (!contract) return false;

    const adminAddress = await contract.admin();
    isAdminWallet = adminAddress.toLowerCase() === walletAddress.toLowerCase();

    updateAdminBadge(isAdminWallet);
    return isAdminWallet;
  } catch (error) {
    console.warn("Admin check gagal:", error);
    updateAdminBadge(false);
    return false;
  }
}

function updateAdminBadge(valid) {
  const badge = document.getElementById("adminAccessBadge");
  const adminButton = document.getElementById("goAdminFromVoterBtn");

  if (badge) {
    badge.innerText = valid ? "Admin Terverifikasi" : "Admin belum diverifikasi";
    badge.className = valid ? "badge active-badge" : "badge inactive-badge";
  }

  if (adminButton) {
    adminButton.classList.toggle("hidden", !valid && currentUser?.role !== "admin");
  }
}

async function loadDashboardStatus() {
  try {
    const registrationStatus = document.getElementById("registrationStatus");
    const registrationDesc = document.getElementById("registrationDesc");
    const votingStatus = document.getElementById("votingStatus");
    const votingStatusDesc = document.getElementById("votingStatusDesc");
    const periodBadge = document.getElementById("periodBadge");

    if (!walletAddress) {
      if (registrationStatus) {
        registrationStatus.innerText = "🔗 Hubungkan Wallet";
        registrationStatus.className = "status warning";
      }

      if (registrationDesc) {
        registrationDesc.innerText = "Hubungkan MetaMask untuk mengecek status pendaftaran.";
      }

      if (votingStatus) {
        votingStatus.innerText = "🕘 Belum Dicek";
        votingStatus.className = "status warning";
      }

      if (votingStatusDesc) {
        votingStatusDesc.innerText = "Status voting akan tampil setelah wallet terhubung.";
      }

      if (periodBadge) {
        periodBadge.innerText = "Belum Dicek";
        periodBadge.className = "badge inactive-badge";
      }

      return;
    }

    const contract = await getContract();
    if (!contract) return;

    const isVotingOpen = await contract.votingOpen();
    const voterStatus = await contract.getVoterStatus(walletAddress);

    const isRegistered = voterStatus[0];
    const alreadyVoted = voterStatus[1];

    if (registrationStatus) {
      registrationStatus.innerText = isRegistered ? "✅ Terdaftar" : "❌ Belum Terdaftar";
      registrationStatus.className = isRegistered ? "status success" : "status warning";
    }

    if (registrationDesc) {
      registrationDesc.innerText = isRegistered
        ? "Wallet Anda telah terdaftar sebagai pemilih."
        : "Wallet ini belum terdaftar sebagai pemilih.";
    }

    if (periodBadge) {
      periodBadge.innerText = isVotingOpen ? "Aktif" : "Ditutup";
      periodBadge.className = isVotingOpen ? "badge active-badge" : "badge inactive-badge";
    }

    if (!votingStatus || !votingStatusDesc) return;

    if (!isVotingOpen) {
      votingStatus.innerText = "⛔ Voting Ditutup";
      votingStatus.className = "status warning";
      votingStatusDesc.innerText = "Periode voting belum dibuka atau sudah ditutup.";
    } else if (alreadyVoted) {
      votingStatus.innerText = "✅ Sudah Memilih";
      votingStatus.className = "status success";
      votingStatusDesc.innerText = "Anda sudah melakukan voting.";
    } else {
      votingStatus.innerText = "🕘 Belum Memilih";
      votingStatus.className = "status warning";
      votingStatusDesc.innerText = "Anda belum melakukan voting.";
    }
  } catch (error) {
    console.error(error);
    alert("Gagal membaca status dari smart contract. Cek contract address dan ABI.");
  }
}

async function loadCandidatesFromBlockchain(useFallback = true) {
  try {
    const contract = await getContract();
    if (!contract) throw new Error("Contract tidak tersedia");

    senatCandidates = [];
    dpmCandidates = [];

    const senatCount = Number(await contract.senatCandidateCount());
    const dpmCount = Number(await contract.dpmCandidateCount());

    for (let i = 1; i <= senatCount; i++) {
      const data = await contract.getSenatCandidate(i);

      senatCandidates.push({
        id: Number(data[0]),
        name: data[1],
        vision: data[2],
        voteCount: Number(data[4]),
        emoji: senatEmoji[i - 1] || "👤",
      });
    }

    for (let i = 1; i <= dpmCount; i++) {
      const data = await contract.getDpmCandidate(i);

      dpmCandidates.push({
        id: Number(data[0]),
        name: data[1],
        vision: data[2],
        voteCount: Number(data[4]),
        emoji: dpmEmoji[i - 1] || "👤",
      });
    }

    if (useFallback && senatCandidates.length === 0 && dpmCandidates.length === 0) {
      senatCandidates = fallbackSenatCandidates;
      dpmCandidates = fallbackDpmCandidates;
      showCandidateInfo("Data kandidat belum ditemukan di smart contract, sehingga sistem menampilkan data contoh untuk kebutuhan prototype.");
    } else {
      showCandidateInfo("");
    }

    renderCandidates();
  } catch (error) {
    console.error(error);

    if (useFallback) {
      senatCandidates = fallbackSenatCandidates;
      dpmCandidates = fallbackDpmCandidates;
      renderCandidates();
      showCandidateInfo("Gagal memuat kandidat dari blockchain. Data contoh ditampilkan untuk kebutuhan prototype.");
    } else {
      throw error;
    }
  }
}

function showCandidateInfo(message) {
  const info = document.getElementById("candidateInfo");
  if (!info) return;

  if (!message) {
    info.classList.add("hidden");
    info.innerText = "";
  } else {
    info.classList.remove("hidden");
    info.innerText = message;
  }
}

function renderCandidates() {
  const senatContainer = document.getElementById("senatCandidates");
  const dpmContainer = document.getElementById("dpmCandidates");

  if (!senatContainer || !dpmContainer) return;

  senatContainer.innerHTML = "";
  dpmContainer.innerHTML = "";

  selectedSenat = null;
  selectedDpm = null;

  senatCandidates.forEach((candidate) => {
    const card = createCandidateCard(candidate, "senat");
    senatContainer.appendChild(card);
  });

  dpmCandidates.forEach((candidate) => {
    const card = createCandidateCard(candidate, "dpm");
    dpmContainer.appendChild(card);
  });

  if (senatCandidates.length === 0) {
    senatContainer.innerHTML = `<div class="empty-state">Belum ada kandidat Ketua Senat.</div>`;
  }

  if (dpmCandidates.length === 0) {
    dpmContainer.innerHTML = `<div class="empty-state">Belum ada kandidat DPM.</div>`;
  }
}

function createCandidateCard(candidate, type) {
  const card = document.createElement("div");

  card.className = "candidate-card";
  card.dataset.id = candidate.id;
  card.dataset.type = type;

  card.innerHTML = `
    <input class="candidate-radio" type="radio" name="${type}" />
    <div class="photo">${candidate.emoji}</div>
    <h4>${candidate.name}</h4>
    <p><b>Visi:</b> ${candidate.vision}</p>
    <div class="candidate-votes">Suara saat ini: ${candidate.voteCount ?? 0}</div>
  `;

  card.addEventListener("click", () => selectCandidate(candidate, type));

  return card;
}

function selectCandidate(candidate, type) {
  if (type === "senat") {
    selectedSenat = candidate;
  } else {
    selectedDpm = candidate;
  }

  document.querySelectorAll(`.candidate-card[data-type="${type}"]`).forEach((card) => {
    card.classList.remove("selected");

    const input = card.querySelector("input");
    if (input) input.checked = false;
  });

  const selectedCard = document.querySelector(
    `.candidate-card[data-type="${type}"][data-id="${candidate.id}"]`
  );

  if (selectedCard) {
    selectedCard.classList.add("selected");

    const input = selectedCard.querySelector("input");
    if (input) input.checked = true;
  }
}

function renderConfirmation() {
  const confirmSenat = document.getElementById("confirmSenat");
  const confirmDpm = document.getElementById("confirmDpm");

  confirmSenat.innerHTML = `
    <div class="mini-photo">${selectedSenat.emoji}</div>
    <div>
      <b>${selectedSenat.name}</b>
      <p>${selectedSenat.vision}</p>
    </div>
  `;

  confirmDpm.innerHTML = `
    <div class="mini-photo">${selectedDpm.emoji}</div>
    <div>
      <b>${selectedDpm.name}</b>
      <p>${selectedDpm.vision}</p>
    </div>
  `;
}

async function submitVoteBlockchain() {
  const submitVoteBtn = document.getElementById("submitVoteBtn");

  try {
    if (!walletAddress) {
      alert("Hubungkan MetaMask terlebih dahulu.");
      return;
    }

    if (!selectedSenat || !selectedDpm) {
      alert("Pilih kandidat Senat dan DPM terlebih dahulu.");
      return;
    }

    const contract = await getContract();
    if (!contract) return;

    const isVotingOpen = await contract.votingOpen();

    if (!isVotingOpen) {
      alert("Voting belum dibuka atau sudah ditutup.");
      return;
    }

    const voterStatus = await contract.getVoterStatus(walletAddress);

    const isRegistered = voterStatus[0];
    const alreadyVoted = voterStatus[1];

    if (!isRegistered) {
      alert("Wallet belum terdaftar sebagai pemilih.");
      return;
    }

    if (alreadyVoted) {
      alert("Wallet ini sudah pernah memilih.");
      return;
    }

    submitVoteBtn.disabled = true;
    submitVoteBtn.innerText = "Menunggu konfirmasi MetaMask...";

    const tx = await contract.vote(selectedSenat.id, selectedDpm.id);

    lastTxHash = tx.hash;
    localStorage.setItem("lastTxHash", lastTxHash);

    submitVoteBtn.innerText = "Menunggu transaksi selesai...";

    await tx.wait();

    const proof = {
      wallet: walletAddress,
      hash: tx.hash,
      time: new Date().toLocaleString("id-ID"),
    };

    localStorage.setItem("lastProof", JSON.stringify(proof));
    renderProof(proof);

    await loadDashboardStatus();

    showPage("success");
  } catch (error) {
    console.error(error);

    if (error.reason) {
      alert(error.reason);
    } else if (error.shortMessage) {
      alert(error.shortMessage);
    } else {
      alert("Transaksi gagal atau dibatalkan.");
    }
  } finally {
    submitVoteBtn.disabled = false;
    submitVoteBtn.innerText = "Kirim Suara 🚀";
  }
}

function renderProof(proof) {
  setText("proofWallet", proof?.wallet || walletAddress || "-");
  setText("proofHash", proof?.hash || lastTxHash || "-");
  setText("proofTime", proof?.time || "-");
}

async function loadAdminDashboard() {
  try {
    if (!walletAddress) {
      setText("adminTotalVoter", "-");
      setText("adminTotalVotes", "-");
      setText("adminSenatCount", "-");
      setText("adminDpmCount", "-");
      renderAdminCandidateList([], []);
      return;
    }

    const contract = await getContract();
    if (!contract) return;

    await checkAdminAccess();

    const isVotingOpen = await contract.votingOpen();
    const senatCount = Number(await contract.senatCandidateCount());
    const dpmCount = Number(await contract.dpmCandidateCount());
    const totalVotes = Number(await contract.totalVotes());

    setText("adminTotalVoter", "-");
    setText("adminTotalVotes", totalVotes);
    setText("adminSenatCount", senatCount);
    setText("adminDpmCount", dpmCount);

    const adminVotingBadge = document.getElementById("adminVotingBadge");

    if (adminVotingBadge) {
      adminVotingBadge.innerText = isVotingOpen ? "Aktif" : "Ditutup";
      adminVotingBadge.className = isVotingOpen ? "badge active-badge" : "badge inactive-badge";
    }

    await loadCandidatesFromBlockchain(false);
    renderAdminCandidateList(senatCandidates, dpmCandidates);
  } catch (error) {
    console.error(error);
    renderAdminCandidateList([], []);
    alert("Gagal memuat dashboard admin. Cek contract address, ABI, dan jaringan Sepolia.");
  }
}

function renderAdminCandidateList(senatList, dpmList) {
  const container = document.getElementById("adminCandidateList");
  if (!container) return;

  const allCandidates = [
    ...senatList.map((candidate) => ({ ...candidate, typeLabel: "Ketua Senat" })),
    ...dpmList.map((candidate) => ({ ...candidate, typeLabel: "DPM" })),
  ];

  if (allCandidates.length === 0) {
    container.innerHTML = `<div class="empty-state">Belum ada data kandidat yang terbaca.</div>`;
    return;
  }

  container.innerHTML = allCandidates.map((candidate) => `
    <div class="candidate-row">
      <div>
        <b>${candidate.name}</b>
        <p>${candidate.typeLabel}</p>
      </div>
      <span>${candidate.voteCount ?? 0} suara</span>
    </div>
  `).join("");
}

async function runAdminTransaction(callback, successMessage) {
  try {
    if (!walletAddress) {
      alert("Hubungkan MetaMask admin terlebih dahulu.");
      return;
    }

    const adminValid = await checkAdminAccess();

    if (!adminValid) {
      alert("Wallet ini bukan wallet admin smart contract.");
      return;
    }

    const tx = await callback();

    alert("Transaksi dikirim. Tunggu konfirmasi blockchain.");

    await tx.wait();

    alert(successMessage);

    await loadAdminDashboard();
    await loadDashboardStatus();
  } catch (error) {
    console.error(error);

    if (error.reason) {
      alert(error.reason);
    } else if (error.shortMessage) {
      alert(error.shortMessage);
    } else {
      alert("Transaksi admin gagal. Pastikan fungsi smart contract sesuai dengan ABI di script.js.");
    }
  }
}

function logout() {
  currentUser = null;
  walletAddress = "";
  isAdminWallet = false;

  localStorage.removeItem("currentUser");

  updateUserUI();
  updateWalletUI();
  updateAdminBadge(false);

  showPage("login");
}

// EVENT LISTENERS

document.getElementById("loginBtn").addEventListener("click", async () => {
  const nim = document.getElementById("nimInput").value.trim();
  const password = document.getElementById("passwordInput").value.trim();

  if (!nim || !password) {
    alert("NIM/Email dan password wajib diisi.");
    return;
  }

  const key = nim.toLowerCase();

  const nameInput = document.getElementById("nameInput");
  const customName = nameInput ? nameInput.value.trim() : "";

  const user = demoUsers[key] || {
    name: customName || "Mahasiswa FT",
    nim: nim,
    role: "voter"
  };

  setCurrentUser(user);

  if (user.role === "admin") {
    showPage("admin");
    await loadAdminDashboard();
  } else {
    showPage("dashboard");
    await loadDashboardStatus();
  }
});

document.getElementById("connectWalletBtn").addEventListener("click", async () => {
  const connected = await connectWallet();
  if (!connected) return;

  const adminValid = await checkAdminAccess();

  if (adminValid) {
    setCurrentUser({
      name: "Admin Panitia",
      nim: "ADMIN",
      role: "admin"
    });

    showPage("admin");
    await loadAdminDashboard();
  } else {
    if (!currentUser) {
      setCurrentUser({
        name: "Mahasiswa FT",
        nim: "Wallet Login",
        role: "voter"
      });
    }

    showPage("dashboard");
    await loadDashboardStatus();
  }
});

document.getElementById("topConnectBtn").addEventListener("click", connectWallet);
document.getElementById("adminConnectBtn").addEventListener("click", connectWallet);

document.getElementById("startVoteBtn").addEventListener("click", async () => {
  if (!walletAddress) {
    alert("Hubungkan MetaMask terlebih dahulu.");
    return;
  }

  await loadDashboardStatus();
  await loadCandidatesFromBlockchain(true);

  showPage("candidate");
});

document.getElementById("viewProofBtn").addEventListener("click", () => {
  const proof = JSON.parse(localStorage.getItem("lastProof") || "null");

  if (proof || lastTxHash) {
    renderProof(proof);
  } else {
    renderProof({
      wallet: walletAddress || "-",
      hash: "Transaction hash tidak tersimpan di browser ini",
      time: "Status voting sudah dibaca dari smart contract",
    });
  }

  showPage("success");
});

document.getElementById("backToDashboardBtn").addEventListener("click", async () => {
  await loadDashboardStatus();
  showPage("dashboard");
});

document.getElementById("backDashboardBtn2").addEventListener("click", async () => {
  await loadDashboardStatus();
  showPage("dashboard");
});

document.getElementById("goConfirmBtn").addEventListener("click", () => {
  if (!selectedSenat || !selectedDpm) {
    alert("Pilih kandidat Senat dan DPM terlebih dahulu.");
    return;
  }

  renderConfirmation();
  showPage("confirm");
});

document.getElementById("closeConfirmBtn").addEventListener("click", () => showPage("candidate"));
document.getElementById("changeChoiceBtn").addEventListener("click", () => showPage("candidate"));
document.getElementById("submitVoteBtn").addEventListener("click", submitVoteBlockchain);

document.getElementById("copyHashBtn").addEventListener("click", () => {
  const proof = JSON.parse(localStorage.getItem("lastProof") || "null");
  const hash = proof?.hash || lastTxHash;

  if (!hash || hash.includes("tidak tersimpan")) return;

  navigator.clipboard.writeText(hash);
  alert("Transaction hash berhasil disalin.");
});

document.getElementById("backHomeBtn").addEventListener("click", async () => {
  await loadDashboardStatus();
  showPage("dashboard");
});

document.getElementById("logoutBtn").addEventListener("click", logout);
document.getElementById("adminLogoutBtn").addEventListener("click", logout);

document.getElementById("goAdminFromVoterBtn").addEventListener("click", async () => {
  showPage("admin");
  await loadAdminDashboard();
});

document.getElementById("goVoterFromAdminBtn").addEventListener("click", async () => {
  showPage("dashboard");
  await loadDashboardStatus();
});

document.getElementById("openVotingBtn").addEventListener("click", async () => {
  const contract = await getContract();
  if (!contract) return;

  await runAdminTransaction(() => contract.openVoting(), "Voting berhasil dibuka.");
});

document.getElementById("closeVotingAdminBtn").addEventListener("click", async () => {
  const contract = await getContract();
  if (!contract) return;

  await runAdminTransaction(() => contract.closeVoting(), "Voting berhasil ditutup.");
});

document.getElementById("registerVoterBtn").addEventListener("click", async () => {
  const voterWallet = document.getElementById("voterWalletInput").value.trim();

  if (!ethers.isAddress(voterWallet)) {
    alert("Wallet address pemilih tidak valid.");
    return;
  }

  const contract = await getContract();
  if (!contract) return;

  await runAdminTransaction(
    () => contract.registerVoter(voterWallet),
    "Voter berhasil didaftarkan."
  );

  document.getElementById("voterWalletInput").value = "";
});

document.getElementById("addCandidateBtn").addEventListener("click", async () => {
  const type = document.getElementById("candidateTypeInput").value;
  const name = document.getElementById("candidateNameInput").value.trim();
  const vision = document.getElementById("candidateVisionInput").value.trim();

  if (!name || !vision) {
    alert("Nama dan visi kandidat wajib diisi.");
    return;
  }

  const contract = await getContract();
  if (!contract) return;

  if (type === "senat") {
    await runAdminTransaction(
      () => contract.addSenatCandidate(name, vision),
      "Kandidat Ketua Senat berhasil ditambahkan."
    );
  } else {
    await runAdminTransaction(
      () => contract.addDpmCandidate(name, vision),
      "Kandidat DPM berhasil ditambahkan."
    );
  }

  document.getElementById("candidateNameInput").value = "";
  document.getElementById("candidateVisionInput").value = "";
});

if (window.ethereum) {
  window.ethereum.on("accountsChanged", async (accounts) => {
    walletAddress = accounts[0] || "";

    updateWalletUI();
    await checkAdminAccess();

    if (walletAddress) {
      await loadDashboardStatus();

      if (pages.admin.classList.contains("active")) {
        await loadAdminDashboard();
      }
    }
  });

  window.ethereum.on("chainChanged", () => window.location.reload());
}

updateUserUI();
updateWalletUI();
loadDashboardStatus();

if (currentUser?.role === "admin") {
  showPage("admin");
} else if (currentUser) {
  showPage("dashboard");
}