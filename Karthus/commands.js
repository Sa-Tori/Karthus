// Karthus/commands.js
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelSelectMenuBuilder,
    ChannelType,
    ComponentType,
    MessageFlags, // Добавлено для исправления предупреждения ephemeral
} = require('discord.js');

const poetry = require('./poetry.json');

function isFinded2(s, list) {
    return list.some((word) => s.toLowerCase().includes(word));
}

async function say(message, client) {
    const numbers = [' 1', ' 2', ' 3', ' 4', ' 5', ' 6', ' 7', ' 8', ' 9', ' 0'];
    const p1 = message.content.indexOf(' ');
    let text = message.content.substring(p1 + 1);

    if (!isFinded2(message.content, numbers)) {
        await message.channel.send(text);
    } else {
        const p2 = text.indexOf(' ');
        const ch_id = text.substring(0, p2);
        text = text.substring(p2 + 1);
        const targetChannel = client.channels.cache.get(ch_id);
        if (targetChannel) await targetChannel.send(text);
    }
    await message.delete();
}

async function del(message, client) {
    const p1 = message.content.indexOf(' ');
    const mes_id = message.content.substring(p1 + 1);
    const channel = client.channels.cache.get(message.channel.id);
    const targetMessage = channel.messages.cache.get(mes_id);
    if (targetMessage) await targetMessage.delete();
    await message.delete();
}

// ============================================================
// Поиск кастомного эмодзи по имени среди всех серверов бота
// ============================================================
async function findEmojiByName(client, name, preferGuildId) {
    if (preferGuildId) {
        const guild = client.guilds.cache.get(preferGuildId);
        if (guild) {
            const found = guild.emojis.cache.find((e) => e.name === name);
            if (found) return found;
        }
    }

    const cached = client.emojis.cache.find((e) => e.name === name);
    if (cached) return cached;

    for (const guild of client.guilds.cache.values()) {
        try {
            const emojis = await guild.emojis.fetch();
            const found = emojis.find((e) => e.name === name);
            if (found) return found;
        } catch {
            // нет прав на просмотр эмодзи сервера
        }
    }
    return null;
}

// Проверка прав бота на изменение описания канала
function canChangeTopic(channel, client) {
    const permissions = channel.permissionsFor(client.user);
    if (!permissions) return { ok: false, reason: 'Не удалось получить права (бот не в канале?)' };

    if (!permissions.has('ManageChannels')) {
        return { ok: false, reason: 'Нет права «Управлять каналами» (ManageChannels)' };
    }
    return { ok: true };
}

// ============================================================
// kemj — кастомные эмодзи в их код
// ============================================================
async function kemj(message, client) {
    const raw = message.content.slice(4).trim();

    if (!raw) {
        return message.reply(
            'Использование: `kemj <эмодзи>` — можно вставить готовый эмодзи ' +
            'или написать `:имя:` (например `kemj :fire1:`).'
        );
    }

    const COMBINED = /<a?:[^:]+:\d+>|:[A-Za-z0-9_]+:/g;
    const currentGuildId = message.guild ? message.guild.id : null;

    const plainNames = new Set();
    let scan;
    const scanner = new RegExp(COMBINED.source, 'g');
    while ((scan = scanner.exec(raw)) !== null) {
        if (!scan[0].startsWith('<')) {
            plainNames.add(scan[0].slice(1, -1));
        }
    }

    const nameToEmoji = new Map();
    for (const name of plainNames) {
        const emoji = await findEmojiByName(client, name, currentGuildId);
        nameToEmoji.set(name, emoji);
    }

    const warnings = [];
    let replacedAny = false;

    const output = raw.replace(COMBINED, (match) => {
        if (match.startsWith('<')) {
            replacedAny = true;
            return '\\' + match;
        }

        const name = match.slice(1, -1);
        const emoji = nameToEmoji.get(name);
        if (!emoji) {
            warnings.push(
                `\`${match}\` — эмодзи с именем \`${name}\` не найден среди доступных боту.`
            );
            return match;
        }
        replacedAny = true;
        const prefix = emoji.animated ? '<a' : '<';
        return `\\${prefix}:${emoji.name}:${emoji.id}>`;
    });

    if (!replacedAny) {
        return message.reply(
            'Не найдено ни одного кастомного эмодзи. ' +
            'Вставьте эмодзи или напишите `:имя:` (например `:fire1:`).'
        );
    }

    let reply = output;
    if (warnings.length) {
        reply += '\n\n⚠️ ' + warnings.join('\n⚠️ ');
    }
    if (reply.length > 2000) reply = output;

    await message.reply(reply);
}

// ============================================================
// kchemj — изменение описания канала
// ============================================================
const CATEGORIES = {
    hw: 'Хеллоуин',
    ng: 'Новый Год',
    spr: 'Весна',
    other: 'Другое',
};

async function kchemj(message, client) {
    const args = message.content.split(/\s+/).slice(1);
    const presetChannelId = args[0] || null;

    const uiMsg = await message.channel.send({
        content:
            '**Управление описанием канала**\n' +
            'Выберите канал из списка и нажмите «Заменить» или «Дописать».',
        components: [buildChannelRow(), buildModeRow()],
    });

    try { await message.delete(); } catch (e) { /* нет прав */ }

    let selectedChannel = null;
    if (presetChannelId) {
        const ch = client.channels.cache.get(presetChannelId);
        if (ch && typeof ch.isTextBased === 'function' && ch.isTextBased()) {
            selectedChannel = ch;
        }
    }
    let mode = null;

    const componentCollector = uiMsg.createMessageComponentCollector({
        filter: (i) => i.user.id === message.author.id,
        time: 5 * 60 * 1000, // 5 минут
    });

    componentCollector.on('collect', async (i) => {
        try {
            // --- Выбор канала ---
            if (i.componentType === ComponentType.ChannelSelect) {
                const ch = client.channels.cache.get(i.values[0]);
                if (!ch) {
                    return i.reply({ content: 'Канал не найден.', flags: MessageFlags.Ephemeral });
                }
                selectedChannel = ch;
                return i.reply({
                    content: `Выбран канал: <#${ch.id}>\nТеперь нажмите «Заменить» или «Дописать».`,
                    flags: MessageFlags.Ephemeral,
                });
            }

            // --- Кнопки ---
            if (i.componentType === ComponentType.Button) {
                // Режим
                if (i.customId === 'kchemj_replace' || i.customId === 'kchemj_append') {
                    if (!selectedChannel) {
                        return i.reply({
                            content: 'Сначала выберите канал через меню выше.',
                            flags: MessageFlags.Ephemeral,
                        });
                    }
                    mode = i.customId === 'kchemj_replace' ? 'replace' : 'append';

                    await i.update({
                        content:
                            `**Управление описанием канала**\n` +
                            `Канал: <#${selectedChannel.id}>\n` +
                            `Режим: **${mode === 'replace' ? 'Заменить' : 'Дописать'}**\n` +
                            `Выберите категорию:`,
                        components: [buildCategoryRow()],
                    });
                    return;
                }

                // Категория
                if (i.customId.startsWith('kchemj_cat_')) {
                    const catKey = i.customId.replace('kchemj_cat_', '');
                    const arr = Array.isArray(poetry[catKey]) ? poetry[catKey] : [];

                    if (!arr.length) {
                        return i.reply({
                            content: `Массив \`${catKey}\` пуст или отсутствует в poetry.json.`,
                            flags: MessageFlags.Ephemeral,
                        });
                    }

                    const firstEmojis = arr
                        .map((line) => {
                            const m = String(line).match(/<a?:[^:]+:\d+>/);
                            return m ? m[0] : null;
                        })
                        .filter(Boolean);

                    if (!firstEmojis.length) {
                        return i.reply({
                            content: `В строках категории \`${catKey}\` не найдено эмодзи.`,
                            flags: MessageFlags.Ephemeral,
                        });
                    }

                    await i.update({
                        content:
                            `**Управление описанием канала**\n` +
                            `Канал: <#${selectedChannel.id}>\n` +
                            `Режим: **${mode === 'replace' ? 'Заменить' : 'Дописать'}**\n` +
                            `Категория: **${CATEGORIES[catKey] || catKey}**\n\n` +
                            `Нажмите на одну из реакций ниже — соответствующая строка будет применена к описанию канала.`,
                        components: [],
                    });

                    componentCollector.stop('category_chosen');

                    // --- ЛОГ: какие эмодзи будем добавлять ---
                    console.log(`[kchemj] Добавляем реакции:`, firstEmojis);

                    for (const emoji of firstEmojis) {
                        try {
                            await uiMsg.react(emoji);
                            console.log(`[kchemj] Реакция ${emoji} добавлена.`);
                        } catch (err) {
                            console.error(`[kchemj] Не удалось добавить реакцию ${emoji}:`, err.message);
                        }
                    }

                    // --- ЛОГ: проверка прав на изменение канала ---
                    const permCheck = canChangeTopic(selectedChannel, client);
                    if (!permCheck.ok) {
                        console.warn(`[kchemj] ПРЕДУПРЕЖДЕНИЕ: ${permCheck.reason}`);
                        // Не прерываем выполнение, вдруг права есть на самом деле, 
                        // но лучше предупредить в чат
                        await message.channel.send(`⚠️ Внимание: ${permCheck.reason}. Изменение описания может не сработать.`);
                    } else {
                        console.log(`[kchemj] Права на изменение канала ${selectedChannel.id} в порядке.`);
                    }

                    // Ждём реакцию с подробными логами
                    try {
                        console.log(`[kchemj] Ожидание реакции от пользователя ${message.author.id}...`);
                        const collected = await uiMsg.awaitReactions({
                            filter: (reaction, user) => {
                                console.log(`[kchemj DEBUG] Реакция от ${user.id}, эмодзи ${reaction.emoji.name} (${reaction.emoji.id})`);
                                if (user.bot || user.id !== message.author.id) return false;
                                if (!reaction.emoji.id) return false;
                                const tail = `:${reaction.emoji.id}>`;
                                const match = firstEmojis.some((e) => e.endsWith(tail));
                                console.log(`[kchemj DEBUG] Подходит под фильтр? ${match}`);
                                return match;
                            },
                            max: 1,
                            time: 5 * 60 * 1000,
                            errors: ['time'],
                        });

                        const reaction = collected.first();
                        console.log(`[kchemj] Поймана реакция: ${reaction.emoji.name} (${reaction.emoji.id})`);

                        const tail = `:${reaction.emoji.id}>`;
                        const idx = firstEmojis.findIndex((e) => e.endsWith(tail));
                        console.log(`[kchemj] Индекс выбранной строки в массиве: ${idx}`);

                        if (idx === -1) {
                            console.error('[kchemj] ОШИБКА: Не удалось найти индекс строки для реакции!');
                            return;
                        }

                        const lineToApply = String(arr[idx]);
                        const targetChannel = client.channels.cache.get(selectedChannel.id);

                        if (!targetChannel) {
                            return message.channel.send('Канал не найден (возможно, он был удалён).');
                        }

                        let newTopic;
                        if (mode === 'replace') {
                            newTopic = lineToApply;
                        } else {
                            const current = targetChannel.topic || '';
                            newTopic = (current + lineToApply).trim();
                        }

                        console.log(`[kchemj] Пытаюсь установить описание канала ${targetChannel.id}. Длина: ${newTopic.length} символов.`);

                        if (newTopic.length > 1024) {
                            return message.channel.send(
                                `Не удалось обновить описание: итоговая длина ${newTopic.length} символов, максимум 1024.`
                            );
                        }

                        // Попытка изменить описание канала с выводом ошибки в чат
                        try {
                            await targetChannel.setTopic(newTopic);
                            console.log(`[kchemj] УСПЕХ: Описание канала ${targetChannel.id} изменено.`);
                            await message.channel.send(
                                `Описание канала <#${selectedChannel.id}> ` +
                                `${mode === 'replace' ? 'заменено' : 'дополнено'}.`
                            );
                            try { await uiMsg.delete(); } catch (e) { /* ignore */ }
                        } catch (err) {
                            console.error('[kchemj] Ошибка setTopic:', err);
                            await message.channel.send(`❌ Не удалось изменить описание канала. Причина: \`${err.message}\`. Проверьте, есть ли у бота право «Управлять каналами».`);
                        }

                    } catch (err) {
                        if (/time/i.test(err.message)) {
                            console.log('[kchemj] Тайм-аут ожидания реакции.');
                            try {
                                await uiMsg.edit({
                                    content: 'Время ожидания истекло. Отправьте `kchemj` заново.',
                                    components: [],
                                });
                                await uiMsg.reactions.removeAll();
                            } catch (e) { /* ignore */ }
                        } else {
                            console.error('[kchemj] awaitReactions error:', err);
                        }
                    }
                    return;
                }
            }
        } catch (err) {
            console.error('[kchemj] collect error:', err);
            if (!i.replied && !i.deferred) {
                try {
                    await i.reply({ content: 'Произошла ошибка при обработке.', flags: MessageFlags.Ephemeral });
                } catch (e) { /* ignore */ }
            }
        }
    });

    componentCollector.on('end', async (_, reason) => {
        if (reason === 'time') {
            try {
                await uiMsg.edit({
                    content: 'Время ожидания истекло. Отправьте `kchemj` заново.',
                    components: [],
                });
            } catch (e) { /* ignore */ }
        }
    });
}

function buildChannelRow() {
    return new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId('kchemj_channel')
            .setPlaceholder('Выберите канал')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    );
}

function buildModeRow() {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('kchemj_replace')
            .setLabel('Заменить')
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId('kchemj_append')
            .setLabel('Дописать')
            .setStyle(ButtonStyle.Success)
    );
}

function buildCategoryRow() {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('kchemj_cat_hw').setLabel('Хеллоуин').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('kchemj_cat_ng').setLabel('Новый Год').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('kchemj_cat_spr').setLabel('Весна').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('kchemj_cat_other').setLabel('Другое').setStyle(ButtonStyle.Secondary)
    );
}

module.exports = async function (message, client) {
    if (message.author.bot) return;

    const isAdmin = Array.isArray(poetry.owners) && poetry.owners.includes(message.author.id);

    const args = message.content.split(' ').slice(1);
    const amount = args.join(' ');

    if (message.content.startsWith('delete') && isAdmin) {
        if (!amount) return message.channel.send('Вы не указали, сколько сообщений нужно удалить!');
        if (isNaN(amount)) return message.channel.send('Это не число!');
        if (amount > 100) return message.channel.send('Вы не можете удалить более 100 сообщений!');
        if (amount < 1) return message.channel.send('Введите число больше 1!');

        const messages = await message.channel.messages.fetch({ limit: amount });
        await message.channel.bulkDelete(messages);
        message.channel.send(`Удалено ${amount} сообщений!`);
        return;
    }

    if (message.content.startsWith('ksay') && isAdmin) {
        await say(message, client);
        return;
    }

    if (message.content.startsWith('К!удали') && isAdmin) {
        await del(message, client);
        return;
    }

    if (message.content === 'kemj' || message.content.startsWith('kemj ')) {
        await kemj(message, client);
        return;
    }

    if (message.content.startsWith('kchemj') && isAdmin) {
        await kchemj(message, client);
        return;
    }
};