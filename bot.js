const { Client, GatewayIntentBits, SlashCommandBuilder, REST, Routes, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

// ============================================================
// ⚙️  CONFIGURATION — Modifie ces valeurs selon ton serveur
// ============================================================
const CONFIG = {
  TOKEN: 'MTUxNjAxMzgyMjAyNzEwODQ3Mg.GCCWQP.at4Co_0oGXmHoUhXKobgdboiUKhMZ_wOEnLEOM',
  CLIENT_ID: '1516013822027108472',         // ID de l'application Discord
  GUILD_ID: '1453807600700493911',          // ID de ton serveur Discord
  CANAL_CANDIDATURES: '1516010130477416498', // Salon où les patrons reçoivent les récaps
  CANAL_PANEL: '1516009658563821660',        // Salon avec le bouton "Postuler"
};

// ============================================================
// 📌  PANEL DE CANDIDATURE
// ============================================================
async function envoyerPanel() {
  try {
    const guild = await client.guilds.fetch(CONFIG.GUILD_ID);
    const canal = await guild.channels.fetch(CONFIG.CANAL_PANEL);

    // Supprime les anciens messages du bot dans ce salon
    const messages = await canal.messages.fetch({ limit: 20 });
    const botMessages = messages.filter(m => m.author.id === client.user.id);
    for (const msg of botMessages.values()) await msg.delete().catch(() => {});

    // Envoie le panel
    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('📋 Candidatures')
      .setDescription(
        `Vous souhaitez rejoindre notre équipe ?\n\n` +
        `Cliquez sur le bouton **"Postuler"** ci-dessous pour remplir votre formulaire de candidature.\n\n` +
        `> 📩 Le formulaire vous sera envoyé en **message privé**.\n` +
        `> ✅ Assurez-vous d'avoir vos **DMs ouverts**.\n` +
        `> ⏱️ Le formulaire comporte **${QUESTIONS.length} questions**.`
      )
      .setFooter({ text: 'Bonne chance à tous les candidats !' })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('postuler')
        .setLabel('📝 Postuler')
        .setStyle(ButtonStyle.Primary),
    );

    await canal.send({ embeds: [embed], components: [row] });
    console.log('✅ Panel de candidature envoyé !');
  } catch (err) {
    console.error('❌ Erreur lors de l\'envoi du panel :', err.message);
  }
}


const QUESTIONS = [
  { key: 'nom',         label: '📛 Nom',          question: '**Question 1/6 — Nom**\nQuel est ton **nom de famille** ?' },
  { key: 'prenom',      label: '👤 Prénom',        question: '**Question 2/6 — Prénom**\nQuel est ton **prénom** ?' },
  { key: 'age',         label: '🎂 Âge',           question: '**Question 3/6 — Âge**\nQuel est ton **âge** ?' },
  { key: 'experience',  label: '💼 Expérience',    question: '**Question 4/6 — Expérience**\nDécris ton **expérience professionnelle** (ou écris "Aucune" si tu débutes).' },
  { key: 'disponibilite', label: '🗓️ Disponibilité', question: '**Question 5/6 — Disponibilité**\nQuelles sont tes **disponibilités** ? (ex: temps plein, week-ends, soirs...)' },
  { key: 'motivations', label: '🔥 Motivations',   question: '**Question 6/6 — Motivations**\nPourquoi souhaites-tu **rejoindre notre équipe** ? Explique tes motivations.' },
];

// ============================================================
// 🤖  INITIALISATION DU BOT
// ============================================================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// Stockage temporaire des sessions de candidature en cours
const sessions = new Map(); // userId -> { step, answers, guild }

// ============================================================
// 📝  ENREGISTREMENT DE LA COMMANDE SLASH
// ============================================================
async function registerCommands() {
  const commands = [
    new SlashCommandBuilder()
      .setName('candidature')
      .setDescription('Lancer une candidature pour rejoindre l\'équipe')
      .toJSON(),
    new SlashCommandBuilder()
      .setName('setup-candidatures')
      .setDescription('(Admin) Configurer le salon de réception des candidatures')
      .toJSON(),
  ];

  const rest = new REST({ version: '10' }).setToken(CONFIG.TOKEN);

  try {
    console.log('⏳ Enregistrement des commandes slash...');
    await rest.put(Routes.applicationGuildCommands(CONFIG.CLIENT_ID, CONFIG.GUILD_ID), { body: commands });
    console.log('✅ Commandes enregistrées avec succès !');
  } catch (error) {
    console.error('❌ Erreur lors de l\'enregistrement des commandes :', error);
  }
}

// ============================================================
// 🚀  ÉVÉNEMENTS DU BOT
// ============================================================
client.once('ready', async () => {
  console.log(`✅ Bot connecté en tant que ${client.user.tag}`);
  await registerCommands();
  await envoyerPanel();
});

// --- Gestion des commandes slash ---
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  // ── /candidature ──────────────────────────────────────────
  if (interaction.commandName === 'candidature') {
    const userId = interaction.user.id;

    // Vérifie si une session est déjà en cours
    if (sessions.has(userId)) {
      return interaction.reply({
        content: '⚠️ Tu as déjà une candidature en cours ! Réponds à la question dans tes **Messages Privés**.',
        ephemeral: true,
      });
    }

    // Démarre la session
    sessions.set(userId, {
      step: 0,
      answers: {},
      guild: interaction.guild,
      guildId: interaction.guildId,
    });

    // Confirme dans le salon et envoie la 1ère question en DM
    try {
      const dm = await interaction.user.createDM();
      await dm.send({
        embeds: [
          new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('📋 Formulaire de candidature')
            .setDescription(
              `Bienvenue dans le processus de candidature de **${interaction.guild.name}** !\n\n` +
              `Je vais te poser **${QUESTIONS.length} questions**. Réponds simplement en envoyant un message.\n\n` +
              `> ⏱️ Tu as **5 minutes** pour répondre à chaque question.\n` +
              `> ❌ Tape \`annuler\` à tout moment pour abandonner.\n\n` +
              `Commençons ! 👇`
            )
            .setFooter({ text: 'Tes réponses seront transmises aux responsables.' })
            .setTimestamp(),
        ],
      });

      // Envoie la 1ère question
      await sendQuestion(interaction.user, 0);

      await interaction.reply({
        content: '✅ **Formulaire envoyé !** Vérifie tes **Messages Privés** pour commencer ta candidature.',
        ephemeral: true,
      });

    } catch {
      sessions.delete(userId);
      await interaction.reply({
        content: '❌ Je n\'arrive pas à t\'envoyer un message privé. Vérifie que tes **DMs sont ouverts** (Paramètres > Confidentialité et sécurité).',
        ephemeral: true,
      });
    }
  }
});

// --- Gestion des réponses en DM ---
client.on('messageCreate', async (message) => {
  // Ignore les bots et les messages dans les salons
  if (message.author.bot) return;
  if (message.guild) return; // On ne traite que les DMs

  const userId = message.author.id;
  const session = sessions.get(userId);
  if (!session) return;

  const content = message.content.trim();

  // Annulation
  if (content.toLowerCase() === 'annuler') {
    sessions.delete(userId);
    return message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0xED4245)
          .setTitle('❌ Candidature annulée')
          .setDescription('Ta candidature a été annulée. Tu peux en démarrer une nouvelle avec `/candidature`.')
      ],
    });
  }

  // Validation basique (pas de réponse vide)
  if (content.length < 1) {
    return message.reply('⚠️ Ta réponse ne peut pas être vide. Réessaie !');
  }

  // Validation de l'âge (question 3)
  const currentQ = QUESTIONS[session.step];
  if (currentQ.key === 'age') {
    const age = parseInt(content);
    if (isNaN(age) || age < 13 || age > 99) {
      return message.reply('⚠️ Merci d\'entrer un âge valide (entre 13 et 99).');
    }
  }

  // Sauvegarde la réponse
  session.answers[currentQ.key] = content;
  session.step++;

  // Toutes les questions ont été répondues ?
  if (session.step >= QUESTIONS.length) {
    sessions.delete(userId);
    await finaliserCandidature(message.author, session);
  } else {
    // Question suivante
    await sendQuestion(message.author, session.step);
  }
});

// ============================================================
// 🔧  FONCTIONS UTILITAIRES
// ============================================================

/** Envoie une question en DM */
async function sendQuestion(user, stepIndex) {
  const q = QUESTIONS[stepIndex];
  const progress = `${'🟦'.repeat(stepIndex + 1)}${'⬜'.repeat(QUESTIONS.length - stepIndex - 1)}`;

  try {
    const dm = await user.createDM();
    await dm.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0x5865F2)
          .setDescription(`${progress} **Étape ${stepIndex + 1}/${QUESTIONS.length}**\n\n${q.question}`)
      ],
    });
  } catch (err) {
    console.error(`Impossible d'envoyer un DM à ${user.tag}:`, err.message);
  }
}

/** Finalise la candidature et envoie le récap dans le salon dédié */
async function finaliserCandidature(user, session) {
  const { answers, guild } = session;

  // Message de confirmation à l'utilisateur
  try {
    const dm = await user.createDM();
    await dm.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0x57F287)
          .setTitle('✅ Candidature envoyée !')
          .setDescription(
            `Merci **${answers.prenom} ${answers.nom}** pour ta candidature !\n\n` +
            `Elle a bien été transmise à notre équipe. Nous reviendrons vers toi dès que possible.\n\n` +
            `Bonne chance ! 🍀`
          )
          .setTimestamp(),
      ],
    });
  } catch (err) {
    console.error('Impossible d\'envoyer la confirmation en DM:', err.message);
  }

  // Récupère le salon de candidatures
  let canalCandidatures;
  try {
    const g = guild || await client.guilds.fetch(session.guildId);
    canalCandidatures = await g.channels.fetch(CONFIG.CANAL_CANDIDATURES);
  } catch {
    console.error(`❌ Salon de candidatures introuvable (ID: ${CONFIG.CANAL_CANDIDATURES})`);
    return;
  }

  // Construit le récapitulatif
  const champsCandidature = QUESTIONS.map((q) => ({
    name: q.label,
    value: answers[q.key] || '*Non renseigné*',
    inline: ['nom', 'prenom', 'age'].includes(q.key),
  }));

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('📋 Nouvelle candidature reçue')
    .setAuthor({
      name: `${user.tag}`,
      iconURL: user.displayAvatarURL({ dynamic: true }),
    })
    .addFields(champsCandidature)
    .addFields({
      name: '🔗 Profil Discord',
      value: `<@${user.id}> (ID: \`${user.id}\`)`,
      inline: false,
    })
    .setFooter({ text: `Candidature soumise le` })
    .setTimestamp();

  // Boutons d'action pour les patrons
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`accept_${user.id}`)
      .setLabel('✅ Accepter')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`refuse_${user.id}`)
      .setLabel('❌ Refuser')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(`pending_${user.id}`)
      .setLabel('⏳ En attente')
      .setStyle(ButtonStyle.Secondary),
  );

  await canalCandidatures.send({ embeds: [embed], components: [row] });
}

// --- Gestion des boutons (accepter/refuser/en attente) ---
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isButton()) return;

  // ── Bouton "Postuler" du panel ────────────────────────────
  if (interaction.customId === 'postuler') {
    const userId = interaction.user.id;

    if (sessions.has(userId)) {
      return interaction.reply({
        content: '⚠️ Tu as déjà une candidature en cours ! Réponds à la question dans tes **Messages Privés**.',
        ephemeral: true,
      });
    }

    sessions.set(userId, {
      step: 0,
      answers: {},
      guild: interaction.guild,
      guildId: interaction.guildId,
    });

    try {
      const dm = await interaction.user.createDM();
      await dm.send({
        embeds: [
          new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('📋 Formulaire de candidature')
            .setDescription(
              `Bienvenue dans le processus de candidature de **${interaction.guild.name}** !\n\n` +
              `Je vais te poser **${QUESTIONS.length} questions**. Réponds simplement en envoyant un message.\n\n` +
              `> ⏱️ Tu as **5 minutes** pour répondre à chaque question.\n` +
              `> ❌ Tape \`annuler\` à tout moment pour abandonner.\n\n` +
              `Commençons ! 👇`
            )
            .setFooter({ text: 'Tes réponses seront transmises aux responsables.' })
            .setTimestamp(),
        ],
      });

      await sendQuestion(interaction.user, 0);

      await interaction.reply({
        content: '✅ **Formulaire envoyé !** Vérifie tes **Messages Privés** pour commencer ta candidature.',
        ephemeral: true,
      });
    } catch {
      sessions.delete(userId);
      await interaction.reply({
        content: '❌ Je n\'arrive pas à t\'envoyer un message privé. Vérifie que tes **DMs sont ouverts** (Paramètres > Confidentialité et sécurité).',
        ephemeral: true,
      });
    }
    return;
  }

  // ── Boutons Accepter / Refuser / En attente ───────────────
  const reviewer = interaction.user;

  const statusMap = {
    accept:  { color: 0x57F287, label: '✅ Acceptée',   emoji: '🎉' },
    refuse:  { color: 0xED4245, label: '❌ Refusée',    emoji: '😔' },
    pending: { color: 0xFEE75C, label: '⏳ En attente', emoji: '⏳' },
  };

  const status = statusMap[action];
  if (!status) return;

  // Met à jour l'embed original
  const originalEmbed = interaction.message.embeds[0];
  const updatedEmbed = EmbedBuilder.from(originalEmbed)
    .setColor(status.color)
    .setFooter({ text: `Statut : ${status.label} — par ${reviewer.tag}` });

  // Garde les boutons actifs si "en attente", les retire si accepté ou refusé
  const components = action === 'pending' ? interaction.message.components : [];
  await interaction.update({ embeds: [updatedEmbed], components });

  // Notifie le candidat en DM
  try {
    const candidat = await client.users.fetch(userId);
    const dm = await candidat.createDM();

    const msgMap = {
      accept:  `${status.emoji} **Bonne nouvelle !** Ta candidature sur **${interaction.guild.name}** a été **acceptée** ! L'équipe va te contacter prochainement.`,
      refuse:  `${status.emoji} Nous sommes désolés, ta candidature sur **${interaction.guild.name}** n'a pas été retenue cette fois. Courage et bonne continuation !`,
      pending: `${status.emoji} Ta candidature sur **${interaction.guild.name}** est actuellement **en cours d'examen**. Nous reviendrons vers toi bientôt.`,
    };

    await dm.send({
      embeds: [
        new EmbedBuilder()
          .setColor(status.color)
          .setTitle(`Mise à jour de ta candidature`)
          .setDescription(msgMap[action])
          .setTimestamp()
      ],
    });
  } catch {
    // Le candidat a peut-être fermé ses DMs
  }

  await interaction.followUp({ content: `✅ Candidature marquée comme **${status.label}**.`, ephemeral: true });
});

// ============================================================
// 🔌  CONNEXION
// ============================================================
client.login(CONFIG.TOKEN);
