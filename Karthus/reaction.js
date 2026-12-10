const poetry = require('./poetry.json');

function getRandom(l, r) {
    return Math.floor(Math.random() * (r - l + 1)) + l;
}

// Безопасный вызов реакции (чтобы бот не падал на удаленных сообщениях)
function safeReact(message, emoji) {
    if (!emoji) return;
    message.react(emoji).catch(err => {
        // Игнорируем 10008 (сообщение удалено) и 10014 (эмодзи недоступно)
        if (err.code !== 10008 && err.code !== 10014) {
            console.error(`[reaction.js] Ошибка при реакции:`, err.message);
        }
    });
}

module.exports = async function (message, client) {
    if (!message.content || message.author.bot) return;
    const content = message.content.toLowerCase();

    if (message.author.id === '519186885331910676' && getRandom(0, 2) === 1) {
        const flowerList = poetry.flower;
        const emojiId = flowerList[getRandom(0, flowerList.length - 1)];
        const emoji = client.emojis.cache.get(emojiId);
        safeReact(message, emoji); // Заменено на безопасный вызов
    }

    if (poetry.owners.includes(message.author.id) && content.includes('присутствия души')) {
        const soulEmojis = ['837282717463871489', '837281812211433472', '837281979773878293', '526735386110722068', '872262702389669969', '526735399314391040', '837282591996248075'];
        for (const id of soulEmojis) {
            try { await message.react(id); } catch (e) { /* игнорируем */ }
        }
    }

    if (content.includes('нов') && content.includes('год')) {
        const sets = [
            ['909086950496018503', '909086950672203836', '909086950605082644'],
            ['909086949128667137', '909086950852538378', '909086950416351252', '909086950143721494', '909086950022053958', '909086950324064256'],
            ['909086949439070278', '909086949883670528', '909086949829124126', '909086949845901373', '909086950064025640', '909086950064009246', '909086950458273823'],
            ['909087018838020146', '909087018838016101', '909087018791882782'],
            ['909086949468418058', '909086949560692818', '909086950030446653', '909086950022078484']
        ];
        const selected = sets[getRandom(0, sets.length - 1)];
        for (const id of selected) {
            try { await message.react(id); } catch (e) { /* игнорируем */ }
        }
    }

    if (content.includes('зажги') || content.includes('гори')) {
        message.channel.send(poetry.ng[getRandom(0, poetry.ng.length - 1)]).catch(() => { });
    }

    const ahegaoChannels = ['523123642293420052', '804838051729637396', '625758087554400266', '816351964278292541', '838111748757127218', '838116275896713277', '838111662254456832', '1457158519920005241'];
    if (getRandom(0, 7) === 4 && message.content.length === 0 && ahegaoChannels.includes(message.channel.id)) {
        const ahegaoList = poetry.ahegao;
        const emojiId = ahegaoList[getRandom(0, ahegaoList.length - 1)];
        const emoji = client.emojis.cache.get(emojiId);
        safeReact(message, emoji); // Заменено на безопасный вызов
    }

    if (poetry.owners.includes(message.author.id) && getRandom(0, 13) === 4 && !content.includes('нов') && !content.includes('год')) {
        const fireList = poetry.fire;
        const emojiId = fireList[getRandom(0, fireList.length - 1)];
        const emoji = client.emojis.cache.get(emojiId);
        if (emoji) safeReact(message, emoji); // Заменено на безопасный вызов
        else console.log('Эмоджи не существует: ' + emojiId);
    }

    if (message.content === 'пика') message.channel.send('<a:cda8:526723928815566848>').catch(() => { });
    if (content.includes('хлеп')) message.channel.send('<a:g2774:760531480824512512>').catch(() => { });

    const ignoredForRandom = ['155149108183695360', '523116257390886954'];
    if (message.content === '!ррм' || (getRandom(0, 50) === 3 && !ignoredForRandom.includes(message.author.id))) {
        const customEmojis = Array.from(client.emojis.cache.values())
            .filter(emoji => emoji.name && emoji.id)
            .map(emoji => emoji.toString());

        const defaultEmojis = [
            '😀', '😂', '🤣', '😊', '😎', '😍', '🤔', '😮', '😢', '😭',
            '🔥', '💩', '💀', '👻', '🤖', '👽', '🎉', '🎃', '❤️', '💔',
            '👍', '👎', '👏', '🙏', '💪', '👀', '🤡', '🤯', '🥳', '✨'
        ];

        const allEmojis = [...customEmojis, ...defaultEmojis];
        const randomEmoji = allEmojis[Math.floor(Math.random() * allEmojis.length)];

        try {
            await message.react(randomEmoji);
        } catch (err) {
            // НЕ выбрасываем ошибку наверх (throw err), а просто логируем
            if (err.code !== 10014 && err.code !== 10008) {
                console.error(`[reaction.js] Ошибка при случайной реакции:`, err.message);
            }
        }
    }
};