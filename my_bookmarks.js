(function () {
    'use strict';

    Lampa.Platform.tv();

    // ─────────────────────────────────────────────
    // Constants
    // ─────────────────────────────────────────────
    var STORAGE_KEY = 'custom_favorites';

    var STAR_SVG = '<svg width="24" height="23" viewBox="0 0 24 23" fill="none" xmlns="http://www.w3.org/2000/svg">'
        + '<path d="M15.6162 7.10981L15.8464 7.55198L16.3381 7.63428L22.2841 8.62965C22.8678 8.72736 23.0999 9.44167 22.6851 9.86381'
        + 'L18.4598 14.1641L18.1104 14.5196L18.184 15.0127L19.0748 20.9752C19.1622 21.5606 18.5546 22.002 18.025 21.738'
        + 'L12.6295 19.0483L12.1833 18.8259L11.7372 19.0483L6.34171 21.738C5.81206 22.002 5.20443 21.5606 5.29187 20.9752'
        + 'L6.18264 15.0127L6.25629 14.5196L5.9069 14.1641L1.68155 9.86381C1.26677 9.44167 1.49886 8.72736 2.08255 8.62965'
        + 'L8.02855 7.63428L8.52022 7.55198L8.75043 7.10981L11.5345 1.76241C11.8078 1.23748 12.5589 1.23748 12.8322 1.76241Z"'
        + ' stroke="currentColor" stroke-width="2.2"></path></svg>';

    // ─────────────────────────────────────────────
    // BookmarkFolder — renders a single folder card
    // on the bookmarks screen
    // ─────────────────────────────────────────────
    function BookmarkFolder(data, params) {
        params = params || {};
        this.data   = data;
        this.params = params;
        this.card   = this.data.length ? this.data[0] : {};

        /** Build the DOM element */
        this.render = function () {
            var self = this;

            this.folder = Lampa.Template.js('bookmarks_folder');
            this.folder.querySelector('.bookmarks-folder__title').innerText =
                Lampa.Lang.translate('custom-type-' + params.media);
            this.folder.querySelector('.bookmarks-folder__num').innerText = this.data.length;

            this.folder.addEventListener('hover:focus', function () {
                if (self.onFocus) self.onFocus(self.folder, self.card);
            });
            this.folder.addEventListener('hover:hover', function () {
                if (self.onHover) self.onHover(self.folder, self.card);
            });
            this.folder.addEventListener('hover:touch', function () {
                if (self.onTouch) self.onTouch(self.folder, self.card);
            });
            this.folder.addEventListener('hover:enter', function () {
                Lampa.Activity.push({
                    url: '',
                    title: params.title + ' - ' + Lampa.Lang.translate('custom-type-' + params.media),
                    component: 'favorite',
                    type: params.category,
                    filter: params.media,
                    page: 1
                });
            });
            this.folder.addEventListener('visible', this.visible.bind(this));
        };

        /** Load a poster thumbnail into the folder */
        this.image = function (src, index) {
            var self = this;
            var img = document.createElement('img');
            img.addClass('card__img');
            img.addClass('i-' + index);
            img.onload = function () {
                self.folder.classList.add('card--loaded');
            };
            img.onerror = function () {
                img.src = './img/img_broken.svg';
            };
            this.folder.querySelector('.bookmarks-folder__body').append(img);
            img.src = src;
        };

        /** Called when the element becomes visible — loads up to 3 poster thumbnails */
        this.visible = function () {
            var self    = this;
            var previews = this.data
                .filter(function (item) { return item.poster_path; })
                .slice(0, 3);

            previews.forEach(function (item, idx) {
                self.image(Lampa.Utils.img(item.poster_path), idx);
            });

            if (previews.length === 0) this.image('./img/img_load.svg');
            if (this.onVisible) this.onVisible(this.folder, data);
        };

        this.destroy = function () { this.folder.remove(); };

        this.render = function (asElement) {
            return asElement ? this.folder : $(this.folder);
        };
    }

    // ─────────────────────────────────────────────
    // CustomFavoritesStorage — manages persisted data
    // ─────────────────────────────────────────────
    function CustomFavoritesStorage() {
        var _cache  = null;
        var _cards  = [];

        /** Load (or initialise) the storage object */
        this.init = function (data) {
            _cache = data || Lampa.Storage.get(STORAGE_KEY, {});
            if (!_cache.customTypes) _cache.customTypes = { card: [] };
            return _cache;
        };

        this.getFavorite = function () {
            if (_cache === null) this.init();
            return _cache;
        };

        /** Return only the names of user-created types (excludes 'card' system key) */
        this.getTypesWithoutSystem = function () {
            return this._getTypesWithoutSystem(this.getFavorite());
        };

        this._getTypesWithoutSystem = function (fav) {
            var system = ['card', 'table'];
            return Object.keys(fav.customTypes || {}).filter(function (k) {
                return system.indexOf(k) === -1;
            });
        };

        /** Check whether a uid already exists in customTypes */
        this.hasTypeId = function (fav, uid) {
            var ct = fav.customTypes;
            for (var k in ct) {
                if (ct.hasOwnProperty(k) && ct[k] === uid) return true;
            }
            return false;
        };

        /** Return all cards across every custom type */
        this.getCards = function (fav) {
            if (!fav && _cards.length > 0) return _cards;
            fav    = fav || this.getFavorite();
            _cards = this._getTypesWithoutSystem(fav).reduce(function (acc, typeName) {
                var uid = fav.customTypes[typeName];
                return fav.hasOwnProperty(uid) ? acc.concat(fav[uid]) : acc;
            }, []);
            return _cards;
        };

        /** Create a new custom bookmark type */
        this.createType = function (name) {
            var fav = this.getFavorite();
            if (fav.customTypes[name]) {
                var err = new Error('custom.fav.name-used');
                err.code = 'custom.fav';
                throw err;
            }
            var uid = Lampa.Utils.uid(8).toLowerCase();
            fav.customTypes[name] = uid;
            fav[uid] = [];
            Lampa.Storage.set(STORAGE_KEY, fav);
            return { name: name, uid: uid, counter: 0 };
        };

        /** Rename an existing custom type */
        this.renameType = function (oldName, newName) {
            var fav = this.getFavorite();
            var uid = fav.customTypes[oldName];
            if (!uid) {
                var err = new Error('custom.fav.not-defined');
                err.code = 'custom.fav';
                throw err;
            }
            if (fav.customTypes[newName]) {
                var err = new Error('custom.fav.name-used');
                err.code = 'custom.fav';
                throw err;
            }
            fav.customTypes[newName] = uid;
            delete fav.customTypes[oldName];
            Lampa.Storage.set(STORAGE_KEY, fav);
            return true;
        };

        /** Delete a custom type and all its card references */
        this.removeType = function (name) {
            var fav = this.getFavorite();
            var uid = fav.customTypes[name];
            if (!uid) {
                var err = new Error('custom.fav.not-defined');
                err.code = 'custom.fav';
                throw err;
            }
            delete fav.customTypes[name];
            delete fav[uid];
            Lampa.Storage.set(STORAGE_KEY, fav);
            return true;
        };

        /** Return the list of cards stored under a given type name */
        this.getTypeList = function (name) {
            var fav = this.getFavorite();
            var uid = fav.customTypes[name];
            if (!uid) {
                var err = new Error('custom.fav.not-defined');
                err.code = 'custom.fav';
                throw err;
            }
            return fav[uid] || [];
        };

        /** Add or remove a card from a custom type (toggle behaviour) */
        this.toggleCard = function (typeName, cardData) {
            var fav = this.getFavorite();
            var uid = fav.customTypes[typeName];
            if (!uid) {
                var err = new Error('custom.fav.not-defined');
                err.code = 'custom.fav';
                throw err;
            }

            var list      = fav[uid] || [];
            fav[uid]      = list;
            var globalCard = fav.customTypes.card;

            if (list.indexOf(cardData.id) === -1) {
                // Add
                if (globalCard.every(function (c) { return c.id !== cardData.id; })) {
                    Lampa.Arrays.insert(globalCard, 0, _cloneCard(cardData));
                }
                Lampa.Arrays.insert(list, 0, cardData.id);
                this._refreshFromStorage(fav);
            } else {
                // Remove
                Lampa.Arrays.remove(list, cardData.id);
                var stillPresent = this._refreshFromStorage(fav).indexOf(cardData.id) >= 0;
                if (!stillPresent) {
                    fav.customTypes.card = globalCard.filter(function (c) {
                        return c.id !== cardData.id;
                    });
                }
            }

            Lampa.Storage.set(STORAGE_KEY, fav);
            return { name: typeName, uid: uid, counter: list.length };
        };

        /** Internal: clone a card object keeping only essential fields */
        function _cloneCard(card) {
            if (!card) return null;
            var clone = card;
            if (Lampa && Lampa.Arrays && Lampa.Utils && Lampa.Utils.cardImgBackground) {
                clone = Lampa.Utils.cardImgBackground(Lampa.Arrays.clone(card));
            }
            return clone;
        }

        /** Reset in-memory cache (called after storage change events) */
        this._refreshFromStorage = function (fav) {
            _cache = null;
            _cards = [];
            return this.getFavorite();
        };
    }

    var favStorage = new CustomFavoritesStorage();

    // ─────────────────────────────────────────────
    // BookmarksUI — manages the bookmarks list screen
    // ─────────────────────────────────────────────
    function BookmarksUI() {}

    /** Render a button for a single custom-type folder on the bookmarks screen */
    BookmarksUI.prototype.renderCustomFavoriteButton = function (typeInfo) {
        var cssClass  = 'custom-type-' + typeInfo.uid;
        var $item     = Lampa.Template.js('register')
            .addClass('selector')
            .addClass(cssClass)
            .addClass('new-custom-type');

        $item.find('.register__name')
            .text(typeInfo.name)
            .addClass(cssClass);
        $item.find('.register__counter')
            .text(typeInfo.counter || 0)
            .addClass(cssClass);

        var $activityRender = Lampa.Activity.active().activity.render();

        // Long-press → rename / remove menu
        $item.on('hover:long', function () {
            var menuItems = [
                { title: Lampa.Lang.translate('rename'),          action: 'rename' },
                { title: Lampa.Lang.translate('settings_remove'), action: 'remove' }
            ];
            var prevFocus = Lampa.Controller.active().name;

            Lampa.Select.show({
                title: Lampa.Lang.translate('title_action'),
                items: menuItems,
                onBack: function () {
                    Lampa.Controller.toggle(prevFocus);
                    Lampa.Controller.toggle('content');
                },
                onSelect: function (selected) {
                    switch (selected.action) {
                        case 'remove': {
                            try {
                                favStorage.removeType(typeInfo.name);
                                $item.remove();
                                Lampa.Controller.toggle(prevFocus);
                                Lampa.Controller.toggle('content');
                            } finally { break; }
                        }
                        case 'rename': {
                            var inputParams = {
                                title:  Lampa.Lang.translate('Изменить имя'),
                                value:  typeInfo.name,
                                free:   true,
                                nosave: true
                            };
                            Lampa.Input.edit(inputParams, function (newName) {
                                if (newName === '' || typeInfo.name === newName || newName === 'card') {
                                    Lampa.Controller.toggle('content');
                                    Lampa.Noty.show(Lampa.Lang.translate('invalid_name'));
                                    return;
                                }
                                try {
                                    favStorage.renameType(typeInfo.name, newName);
                                    $item.find('.register__name').text(newName);
                                    typeInfo.name = newName;
                                } finally {
                                    Lampa.Controller.toggle(prevFocus);
                                    Lampa.Controller.focus($item, $activityRender);
                                }
                            });
                            break;
                        }
                    }
                }
            });
        });

        // Enter → open the folder as a 'favorite' component
        $item.on('hover:enter', function () {
            Lampa.Activity.push({
                url:       '',
                component: 'custom_favorites',
                title:     typeInfo.name,
                type:      typeInfo.uid,
                page:      1
            });
        });

        $('.register:first', $activityRender).before($item);
        return $item;
    };

    /** Update the counter badge of a custom-type button */
    BookmarksUI.prototype.refreshCustomFavoriteIcon = function (typeInfo) {
        var active = Lampa.Activity.active();
        if (active.component === 'bookmarks') {
            $('.register__counter.custom-type-' + typeInfo.uid).text(typeInfo.counter || 0);
        }
    };

    /** Render the "+ Add" button at the top of the bookmarks list */
    BookmarksUI.prototype.renderAddButton = function () {
        var self  = this;
        var $item = Lampa.Template.js('register')
            .addClass('selector')
            .addClass('new-custom-type');

        $item.find('.register__counter').html('<img src="./img/icons/add.svg"/>');
        $('.register:first').before($item);

        $item.on('hover:enter', function () {
            var inputParams = {
                title:  Lampa.Lang.translate('filter_set_name'),
                value:  '',
                free:   true,
                nosave: true
            };
            Lampa.Input.edit(inputParams, function (typeName) {
                if (typeName === '' || typeName === 'card') {
                    Lampa.Controller.toggle('content');
                    Lampa.Noty.show(Lampa.Lang.translate('invalid_name'));
                    return;
                }
                try {
                    var created = favStorage.createType(typeName);
                    self.renderCustomFavoriteButton(created);
                } finally {
                    Lampa.Controller.toggle('content');
                }
            });
        });
    };

    /** Register a ContentRows row that shows custom-folder cards on the home screen */
    BookmarksUI.prototype.registerLines = function () {
        Lampa.ContentRows.addClass({
            index: 1,
            name:  'custom_favs',
            title: Lampa.Lang.translate('custom_favs'),
            screen: ['bookmarks'],
            call: function (component, callback) {
                var fav     = favStorage.getFavorite();
                var medias  = ['movies', 'tv'];
                var results = [];

                favStorage.getTypesWithoutSystem(fav).reverse().forEach(function (typeName) {
                    var uid      = fav.customTypes[typeName];
                    var ids      = fav[uid] || [];
                    var cards    = fav.customTypes.card.filter(function (c) {
                        return ids.indexOf(c.id) !== -1;
                    });
                    var preview  = Lampa.Arrays.clone(cards.slice(0, 20));
                    var inserted = 0;

                    medias.forEach(function (media) {
                        var filtered = Lampa.Utils.filterCardsByType(cards, media);
                        if (filtered.length) {
                            Lampa.Arrays.insert(preview, inserted, {
                                results: filtered,
                                media:   media,
                                params: {
                                    module: Lampa.Maker.module('Card')
                                        .toggle('only', 'full'),
                                    createInstance: function (items) {
                                        return new BookmarkFolder(filtered, {
                                            title:    typeName,
                                            category: uid,
                                            media:    media
                                        });
                                    },
                                    emit: {
                                        onEnter: Lampa.Router.call.bind(
                                            Lampa.Router,
                                            'custom_favorites',
                                            { title: typeName + ' - ' + media, type: uid, filter: media }
                                        )
                                    }
                                }
                            });
                            inserted++;
                        }
                    });

                    preview = preview.slice(0, 20);
                    preview.forEach(function (item) {
                        if (!item.params) {
                            item.params = {
                                emit: {
                                    onEnter: Lampa.Router.call.bind(Lampa.Router, 'full', item),
                                    onFocus: function () {
                                        Lampa.Background.change(Lampa.Utils.cardImgBackground(item));
                                    }
                                }
                            };
                        }
                    });

                    if (preview.length > 0) {
                        results.push({
                            title:       typeName,
                            results:     preview,
                            type:        uid,
                            total_pages: cards.length > 20 ? Math.ceil(cards.length / 20) : 1,
                            icon_svg:    Lampa.Template.get('custom-fav-icon-svg'),
                            icon_bgcolor:'#fd4518',
                            icon_color:  '#fff',
                            params: {
                                module: Lampa.Maker.map('Card')
                                    .toggle(Lampa.Maker.map('Card').prototype.constructor, 'only', 'full'),
                                emit: {
                                    onMore: function () {
                                        Lampa.Activity.push({
                                            type:      uid,
                                            title:     typeName,
                                            component: 'custom_favorites',
                                            page:      2
                                        });
                                    }
                                }
                            }
                        });
                    }
                });

                if (results.length) return results;
            }
        });
    };

    var bookmarksUI = new BookmarksUI();

    // ─────────────────────────────────────────────
    // CardUI — handles the star icon & selectbox
    // on card / full-info screens
    // ─────────────────────────────────────────────
    function CardUI() {

        /**
         * Extend the bookmark selectbox with custom-type checkboxes.
         * Called when the user opens the "Add to bookmarks" dropdown.
         */
        this.extendContextMenu = function (context) {
            var self = this;

            // Find the existing "Bookmarks" item inside the selectbox
            var $bookmarkItem = $('body > .selectbox')
                .find('.selectbox-item__title')
                .filter(function () {
                    return $(this).text() === Lampa.Lang.translate('title_book');
                });

            // Prepend one checkbox per custom type
            favStorage.getTypesWithoutSystem().forEach(function (typeName) {
                var $row = $(
                    '<div class="selectbox-item selector"><div class="selectbox-item__title">'
                    + typeName
                    + '</div><div class="selectbox-item__checkbox"></div></div>'
                );

                $row.insertBefore($bookmarkItem.parent());

                $row.on('hover:enter', function () {
                    var clickedName = $(this).find('.selectbox-item__title').text();
                    var result      = favStorage.toggleCard(clickedName, context.data);
                    $(this).toggleClass('selectbox-item--checked');

                    setTimeout(function () {
                        if (context.card) self.refreshCustomFavoriteIcon(context);
                        else              self.refreshBookmarkIcon();
                    }, 0);

                    bookmarksUI.refreshCustomFavoriteIcon(result);
                });

                // Pre-check if this card is already in the type
                if (favStorage.getTypeList(typeName).indexOf(context.data.id) >= 0) {
                    $row.addClass('selectbox-item--checked');
                }
            });

            // Re-focus the first selector item
            Lampa.Controller.focus($('body > .selectbox').find('.selector'));
            setTimeout(function () {
                var $selectors = $('body > .selectbox').find('.selector');
                if ($selectors.length > 0) {
                    Lampa.Controller.focus($selectors.get(0));
                    Navigator.focus($selectors.get(0));
                }
            }, 10);
        };

        /**
         * Refresh the star icon on a card element based on current custom-type membership.
         */
        this.refreshCustomFavoriteIcon = function (context) {
            var allIds      = favStorage.getCards();
            var $iconsInner = $('.card__icons-inner', context.card);
            var cardId      = context.data.id;
            var inCustom    = allIds.indexOf(cardId) >= 0;
            var $star       = $('.icon--star', $iconsInner);
            var starExists  = $star.length !== 0;
            var starHidden  = starExists && $star.hasClass('hide');

            if (inCustom) {
                if (!starExists) {
                    $iconsInner.prepend(Lampa.Template.get('custom-type'));
                } else if (starHidden) {
                    $star.removeClass('hide');
                }
            } else if (starExists && !starHidden) {
                $star.addClass('hide');
            }
        };

        /**
         * Refresh the bookmark button fill colour on the full-info screen.
         * Orange if the card is in any bookmark list, transparent otherwise.
         */
        this.refreshBookmarkIcon = function () {
            var active = Lampa.Activity.active();
            if (active.component !== 'full') return;

            var card        = active.card;
            var inCustom    = favStorage.getCards().indexOf(card.id) !== -1;
            var nativeCheck = inCustom ? {} : Lampa.Favorite.check(card);
            var isBookmarked = inCustom || Object.keys(nativeCheck)
                .filter(function (k) { return k !== 'any' && k !== 'base'; })
                .some(function (k) { return !!nativeCheck[k]; });

            var $path = $('.button--book svg path', active.activity.render());
            if (isBookmarked) {
                $path.attr('fill', 'currentColor');
            } else {
                $path.attr('fill', 'transparent');
            }
        };
    }

    var cardUI = new CardUI();

    // ─────────────────────────────────────────────
    // Plugin initialisation
    // ─────────────────────────────────────────────
    function init() {
     
    //    if (Lampa.Manifest.origin !== 'plugin') {
    //        Lampa.Noty.show('Ошибка доступа');
     //       return;
        }

        // Guard against double-init
        if (window.custom_favorites) return;
        window.custom_favorites = true;

        // Reset cache whenever storage changes
        Lampa.Storage.listener.follow('change', function (event) {
            if (event.name === STORAGE_KEY) favStorage._refreshFromStorage();
        });

        // ── Patch the Card module ──────────────────
        var CardModule = Lampa.Maker.map('Card');
        var _origCardRender = CardModule.prototype.render;
        CardModule.prototype.render = function () {
            _origCardRender.apply(this);
            cardUI.refreshCustomFavoriteIcon({ data: this.data, card: this.html });
        };

        var _origCardExtendContext = CardModule.prototype.extendContextMenu;
        CardModule.prototype.extendContextMenu = function () {
            var self     = this;
            var linkItem = this.params.filter(function (p) {
                return p.title === Lampa.Lang.translate('settings_input_links');
            })[0];

            var _origLinkItemCall = linkItem.call;
            linkItem.call = function () {
                // Prepend custom-type checkboxes
                var customItems = favStorage.getTypesWithoutSystem().map(function (typeName) {
                    var isChecked = favStorage.getTypeList(typeName).indexOf(self.data.id) >= 0;
                    return {
                        checkbox: true,
                        checked:  isChecked ? self.data.id : undefined,
                        onCheck: function () {
                            favStorage.toggleCard(typeName, self.data);
                            Lampa.Maker.map('Card').prototype.render.call(self);
                        },
                        title: typeName
                    };
                });

                // Wrap native onCheck handlers so the card re-renders after a toggle
                var nativeItems = _origLinkItemCall.apply(linkItem).map(function (item) {
                    if (!item.onCheck) return item;
                    var _origOnCheck = item.onCheck;
                    item.onCheck = function () {
                        _origOnCheck.apply(this, arguments);
                        Lampa.Maker.map('Card').prototype.render.call(self);
                    };
                    return item;
                });

                return customItems.concat(nativeItems);
            };

            _origCardExtendContext.apply(this, arguments);
        };

        // ── Patch Lampa.Favorite.get ───────────────
        // Intercept lookups for custom-type UIDs so the native favourite
        // component can display cards from our storage.
        var _origFavoriteGet = Lampa.Favorite.get;
        Lampa.Favorite.get = function (params) {
            if (!params || !params.type) return _origFavoriteGet.apply(this, arguments);

            var fav = favStorage.getFavorite();
            if (fav
                && fav.hasOwnProperty(params.type)
                && Array.isArray(fav[params.type])
                && favStorage.hasTypeId(fav, params.type)
            ) {
                // Resolve IDs → full card objects via the global card array
                var ids        = fav[params.type];
                var globalCards = fav.customTypes.card;
                var resolved   = [];
                for (var i = 0; i < globalCards.length; i++) {
                    if (ids.indexOf(globalCards[i].id) !== -1) {
                        resolved.push(globalCards[i]);
                    }
                }
                return resolved;
            }

            return _origFavoriteGet.apply(this, arguments);
        };

        // ── Localisation strings ───────────────────
        Lampa.Lang.add({
            rename: {
                en: 'Rename',
                uk: 'Змінити імя',
                ru: 'Изменить имя'
            },
            invalid_name: {
                en: 'Invalid name',
                uk: 'Некоректне імя',
                ru: 'Некорректное имя'
            },
            custom_favs: {
                en: 'Custom bookmarks',
                uk: 'Користувацькі закладки',
                ru: 'Пользовательские закладки'
            }
        });

        // ── Register star icon template ────────────
        Lampa.Template.add('custom-fav-icon-svg', STAR_SVG);
        Lampa.Template.add('custom-type',
            '<div class="card__icon icon--star">' + STAR_SVG + '</div>'
        );

        // Inject CSS
        $('<style>')
            .prop('type', 'text/css')
            .html(
                '.card__icon { position: relative; } '
                + '.icon--star svg { position: absolute; height: 60%; width: 60%; top: 50%; left: 50%; transform: translate(-50%, -50%) }'
                + '.new-custom-type .register__counter { display:flex; justify-content:center; align-items:center }'
                + '.new-custom-type .register__counter img { height:2.2em; padding:0.4em; }'
            )
            .appendTo('head');

        // ── Hook into the 'full' component ────────
        // After a full-info screen renders, wire up the bookmark button
        Lampa.Listener.follow('full', function (event) {
            if (event.type === 'complite') {
                var active = Lampa.Activity.active();
                cardUI.refreshBookmarkIcon();

                var $bookBtn = $('.button--book', active.activity.render());
                $bookBtn.on('hover:enter', function () {
                    cardUI.extendContextMenu({ data: active.card });
                });
            }
        });

        // ── Hook into activity/storage changes ─────
        // When the bookmarks screen is shown, render our custom-type buttons
        Lampa.Storage.listener.follow('change', function (event) {
            if (event.name !== 'activity') return;
            if (Lampa.Activity.active().component === 'bookmarks') {
                if ($('.new-custom-type').length !== 0) return;

                bookmarksUI.renderAddButton();

                var fav = favStorage.getFavorite();
                favStorage.getTypesWithoutSystem(fav).reverse().forEach(function (typeName) {
                    var uid     = fav.customTypes[typeName];
                    var counter = (fav[uid] || []).length;
                    bookmarksUI.renderCustomFavoriteButton({ name: typeName, uid: uid, counter: counter });
                });

                Lampa.Activity.active().activity.toggle();
            }
        });

        // ── Register home-screen content rows ──────
        bookmarksUI.registerLines();
    }

    // Kick off when Lampa signals readiness
    if (window.appready) {
        init();
    } else {
        Lampa.Listener.follow('app', function (event) {
            if (event.type === 'ready') init();
        });
    }

})();
