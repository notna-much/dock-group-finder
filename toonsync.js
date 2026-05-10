jQuery(document).ready(function($){

    let syncedToons = [];
    let activeToonIndex = 0;

    async function fetchToons() {
        let ports = [1547, 1548, 1549, 1550, 1551, 1552];
        let toons = [];

        for (let port of ports) {
            try {
                let res = await fetch(`http://localhost:${port}/all.json`, {
                    headers: {
                        "Authorization": Math.random().toString(36),
                        "User-Agent": "Dock ToonSync Companion"
                    }
                });

                let data = await res.json();
                data._port = port;
                toons.push(data);
            } catch (e) {
                // dead port, ignore
            }
        }

        return toons;
    }

    function safeLower(val) {
        return String(val || "").toLowerCase();
    }

    function getActiveToon() {
        if (!Array.isArray(syncedToons) || !syncedToons.length) return null;
        return syncedToons[activeToonIndex] || syncedToons[0] || null;
    }

    function formatGroupType(type){
        if (ToonSync.group_types && ToonSync.group_types[type]) {
            return ToonSync.group_types[type];
        }
        return String(type || "").replaceAll("_", " ");
    }

    function getTaskCount(toon) {
        return Array.isArray(toon?.tasks) ? toon.tasks.length : 0;
    }

    function getBeanAmount(toon) {
        return parseInt(toon?.beans?.jar?.current || 0, 10);
    }

    function hasTrack(gags, trackName) {
        return !!(gags && gags[trackName] !== null && gags[trackName] !== undefined);
    }

    function getTrackLevel(gags, trackName) {
        if (!hasTrack(gags, trackName)) return 0;
        return parseInt(gags[trackName].level || 0, 10);
    }

    function hasCogDisguise(toon, dept) {
        return !!(toon?.cogsuits?.[dept]?.hasDisguise);
    }

    function getCogLevel(toon, dept) {
        return parseInt(toon?.cogsuits?.[dept]?.level || 0, 10);
    }

    function golfStatsText(toon) {
        return Array.isArray(toon?.golf) ? `${toon.golf.length} golf stat entries` : "No golf stats";
    }

    function racingStatsText(toon) {
        return Array.isArray(toon?.racing) ? `${toon.racing.length} racing stat entries` : "No racing stats";
    }

    function populateActiveToonSelector() {
        let html = "";

        if (!syncedToons.length) {
            html = `<option value="0">No synced Toons yet</option>`;
        } else {
            syncedToons.forEach((toon, index) => {
                let name = toon?.toon?.name || `Toon ${index + 1}`;
                html += `<option value="${index}" ${index === activeToonIndex ? 'selected' : ''}>${name}</option>`;
            });
        }

        $("#active-toon-select").html(html);
    }

    function renderToons(toons){
        let html = "";

        toons.forEach((t, index) => {
            let invasionText = t.invasion
                ? `⚠ ${t.invasion.cog} invasion in ${t.location?.district || "district"}`
                : "No active invasion";

            html += `
                <div class="toon-card ${index === activeToonIndex ? 'active-toon-card' : ''}">
                    <h4>
                        ${t.toon?.name || "Unknown Toon"}
                        ${index === activeToonIndex ? '<span class="active-toon-badge">Active</span>' : ''}
                    </h4>
                    <p>Species: ${t.toon?.species || "Unknown"}</p>
                    <p>Laff: ${t.laff?.current || 0}/${t.laff?.max || 0}</p>
                    <p>District: ${t.location?.district || "Unknown"}</p>
                    <p>Neighborhood: ${t.location?.neighborhood || "Unknown"}</p>
                    <p>Zone: ${t.location?.zone || "Unknown"}</p>
                    <p>Tasks: ${getTaskCount(t)}</p>
                    <p>Beans: ${getBeanAmount(t)}</p>
                    <p>Golf: ${golfStatsText(t)}</p>
                    <p>Racing: ${racingStatsText(t)}</p>
                    <p>${invasionText}</p>
                    <p>Port: ${t._port || "Unknown"}</p>
                </div>
            `;
        });

        $("#toons-list").html(html);
        populateActiveToonSelector();
        prefillGroupForm();
    }

    function prefillGroupForm() {
        let toon = getActiveToon();
        if (!toon) return;

        $("#create-group-district").val(toon.location?.district || "");
        $("#create-group-neighborhood").val(toon.location?.neighborhood || "");
        $("#create-group-zone").val(toon.location?.zone || "");
        $("#create-group-laff").val(toon.laff?.max || "");
        updateDefaultMaxMembers();
    }

    function updateDefaultMaxMembers() {
        let type = $("#create-group-type").val();
        let defaults = {
            vp: 8,
            cfo: 8,
            cj: 8,
            ceo: 8,
            factory: 4,
            mint: 4,
            da_office: 4,
            field_office: 4,
            field_office_4: 4,
            building: 4,
            building_marathon: 4,
            beanfest: 20,
            doodle_training: 8,
            fishing: 8,
            trolley: 4,
            gardening: 8,
            toontask: 4,
            racing: 4,
            golfing: 4,
            chip_dale_golf: 4,
            cog_golf: 4,
            table_games: 8,
            task_force: 8
        };

        $("#create-group-max-members").val(defaults[type] || 4);
    }

    function analyzeTasks(toon){
        let recommendations = [];
        if (!toon || !Array.isArray(toon.tasks)) return recommendations;

        toon.tasks.forEach(task => {
            let objectiveText = safeLower(task?.objective?.text);
            let whereText = safeLower(task?.objective?.where);
            let rewardText = safeLower(task?.reward);
            let typeText = safeLower(task?.type);
            let fullText = `${objectiveText} ${whereText} ${rewardText} ${typeText}`;

            let pushRec = (type, label, detail) => {
                recommendations.push({ type, label, detail });
            };

            if (fullText.includes("sellbot") || fullText.includes("vp")) pushRec("vp", "Sellbot task detected", task?.objective?.text || "Sellbot-related task");
            if (fullText.includes("cashbot") || fullText.includes("cfo")) pushRec("cfo", "Cashbot task detected", task?.objective?.text || "Cashbot-related task");
            if (fullText.includes("lawbot") || fullText.includes("cj")) pushRec("cj", "Lawbot task detected", task?.objective?.text || "Lawbot-related task");
            if (fullText.includes("bossbot") || fullText.includes("ceo")) pushRec("ceo", "Bossbot task detected", task?.objective?.text || "Bossbot-related task");
            if (fullText.includes("factory")) pushRec("factory", "Factory task detected", task?.objective?.text || "Factory-related task");
            if (fullText.includes("mint")) pushRec("mint", "Mint task detected", task?.objective?.text || "Mint-related task");
            if (fullText.includes("da office")) pushRec("da_office", "DA Office task detected", task?.objective?.text || "DA Office-related task");
            if (fullText.includes("field office")) pushRec("field_office", "Field Office task detected", task?.objective?.text || "Field Office-related task");
            if (fullText.includes("4 star") || fullText.includes("four star")) pushRec("field_office_4", "4 Star Field Office task detected", task?.objective?.text || "4 Star Field Office-related task");
            if (fullText.includes("building")) pushRec("building", "Building task detected", task?.objective?.text || "Building-related task");
            if (fullText.includes("fish")) pushRec("fishing", "Fishing task detected", task?.objective?.text || "Fishing-related task");
            if (fullText.includes("flower") || fullText.includes("garden")) pushRec("gardening", "Gardening task detected", task?.objective?.text || "Gardening-related task");
            if (fullText.includes("golf")) pushRec("golfing", "Golf task detected", task?.objective?.text || "Golf-related task");
            if (fullText.includes("race")) pushRec("racing", "Racing task detected", task?.objective?.text || "Racing-related task");
            if (fullText.includes("trolley")) pushRec("trolley", "Trolley task detected", task?.objective?.text || "Trolley-related task");
        });

        return recommendations;
    }

    function analyzeProfile(toon){
        let recommendations = [];
        if (!toon) return recommendations;

        let pushRec = (type, label, detail) => {
            recommendations.push({ type, label, detail });
        };

        if (hasCogDisguise(toon, "s")) pushRec("vp", "Sellbot disguise ready", `Your Sellbot suit is level ${getCogLevel(toon, "s")}.`);
        if (hasCogDisguise(toon, "m")) pushRec("cfo", "Cashbot disguise ready", `Your Cashbot suit is level ${getCogLevel(toon, "m")}.`);
        if (hasCogDisguise(toon, "l")) pushRec("cj", "Lawbot disguise ready", `Your Lawbot suit is level ${getCogLevel(toon, "l")}.`);
        if (hasCogDisguise(toon, "c")) pushRec("ceo", "Bossbot disguise ready", `Your Bossbot suit is level ${getCogLevel(toon, "c")}.`);

        if (getBeanAmount(toon) > 0) pushRec("beanfest", "Beanfest ready", `You have ${getBeanAmount(toon)} jellybeans in your jar.`);
        if (toon?.fish?.rod) pushRec("fishing", "Fishing ready", `Your rod is ${toon.fish.rod.name || "available"}.`);
        if (toon?.flowers?.shovel) pushRec("gardening", "Gardening ready", `Your shovel is ${toon.flowers.shovel.name || "available"}.`);
        if (Array.isArray(toon?.golf)) pushRec("golfing", "Golf stats available", golfStatsText(toon));
        if (Array.isArray(toon?.golf)) pushRec("chip_dale_golf", "Chip & Dale golfing ready", golfStatsText(toon));
        if (Array.isArray(toon?.golf)) pushRec("cog_golf", "Cog golf course ready", golfStatsText(toon));
        if (Array.isArray(toon?.racing)) pushRec("racing", "Racing stats available", racingStatsText(toon));
        if (toon?.cattlelog) pushRec("doodle_training", "Doodle training ready", "Cattlelog data found for this Toon.");

        if (getTrackLevel(toon?.gags, "sound") >= 5) {
            pushRec("factory", "Strong Sound track", "You may be a good fit for Factory groups.");
            pushRec("mint", "Strong Sound track", "You may be a good fit for Mint groups.");
        }

        if (getTrackLevel(toon?.gags, "throw") >= 5 || getTrackLevel(toon?.gags, "squirt") >= 5) {
            pushRec("field_office", "Solid attack tracks", "You may be a good fit for Field Office groups.");
        }

        return recommendations;
    }

    function analyzeInvasion(toon){
        let recommendations = [];
        if (!toon?.invasion) return recommendations;

        let cog = safeLower(toon.invasion.cog);
        let district = toon.location?.district || "your district";

        let pushRec = (type, label, detail) => {
            recommendations.push({ type, label, detail });
        };

        if (cog.includes("sellbot")) {
            pushRec("vp", "Invasion Alert", `${toon.invasion.cog} invasion active in ${district}.`);
            pushRec("factory", "Sellbot invasion active", "Factory and VP traffic may be high right now.");
        }
        if (cog.includes("cashbot")) {
            pushRec("cfo", "Invasion Alert", `${toon.invasion.cog} invasion active in ${district}.`);
            pushRec("mint", "Cashbot invasion active", "Mint and CFO traffic may be high right now.");
        }
        if (cog.includes("lawbot")) {
            pushRec("cj", "Invasion Alert", `${toon.invasion.cog} invasion active in ${district}.`);
            pushRec("da_office", "Lawbot invasion active", "DA Office and CJ traffic may be high right now.");
        }
        if (cog.includes("bossbot")) {
            pushRec("ceo", "Invasion Alert", `${toon.invasion.cog} invasion active in ${district}.`);
            pushRec("cog_golf", "Bossbot invasion active", "Cog Golf Course and CEO traffic may be high right now.");
        }

        return recommendations;
    }

    function dedupeRecommendations(recommendations) {
        let seen = {};
        let cleaned = [];

        recommendations.forEach(rec => {
            let key = `${rec.type}|${rec.label}`;
            if (!seen[key]) {
                seen[key] = true;
                cleaned.push(rec);
            }
        });

        return cleaned;
    }

    function buildRecommendationBanner(groups){
        let activeToon = getActiveToon();
        if (!activeToon) return "";

        let recommendations = [
            ...analyzeInvasion(activeToon),
            ...analyzeTasks(activeToon),
            ...analyzeProfile(activeToon)
        ];

        recommendations = dedupeRecommendations(recommendations);

        let bannerHTML = "";
        let usedTypes = {};
        let displayedCount = 0;

        recommendations.forEach(rec => {
            if (displayedCount >= 6) return;
            if (usedTypes[rec.type]) return;

            let matchingGroups = groups.filter(g => g.type === rec.type);

            if (matchingGroups.length) {
                bannerHTML += `
                    <div class="recommendation-banner">
                        🎯 <strong>${rec.label}:</strong> ${rec.detail}<br>
                        ${matchingGroups.length} matching ${formatGroupType(rec.type)} group(s) available.
                    </div>
                `;
                usedTypes[rec.type] = true;
                displayedCount++;
            }
        });

        if (!bannerHTML && getTaskCount(activeToon) > 0) {
            bannerHTML = `
                <div class="recommendation-banner">
                    📘 Your Toon has active tasks, but no direct group matches were found yet. Create a group and become the signal fire.
                </div>
            `;
        }

        return bannerHTML;
    }

    function isHotGroup(group){
        if (!group.invasion) return false;
        let cog = safeLower(group.invasion.cog);

        return (
            (cog.includes("sellbot") && (group.type === "vp" || group.type === "factory")) ||
            (cog.includes("cashbot") && (group.type === "cfo" || group.type === "mint")) ||
            (cog.includes("lawbot") && (group.type === "cj" || group.type === "da_office")) ||
            (cog.includes("bossbot") && (group.type === "ceo" || group.type === "cog_golf"))
        );
    }

    function getFilters() {
        return {
            search: safeLower($("#filter-search").val()),
            type: $("#filter-type").val(),
            hideType: $("#filter-hide-type").val(),
            district: safeLower($("#filter-district").val()),
            zone: safeLower($("#filter-zone").val()),
            hideFull: $("#filter-hide-full").is(":checked"),
            onlyEligible: $("#filter-only-eligible").is(":checked"),
            sort: $("#filter-sort").val()
        };
    }

    function applyFilters(groups) {
        let filters = getFilters();
        let filtered = groups.filter(g => {
            let haystack = safeLower(`${g.title} ${g.type_label} ${g.district} ${g.neighborhood} ${g.zone} ${g.notes}`);

            if (filters.search && !haystack.includes(filters.search)) return false;
            if (filters.type && g.type !== filters.type) return false;
            if (filters.hideType && g.type === filters.hideType) return false;
            if (filters.district && !safeLower(g.district).includes(filters.district)) return false;
            if (filters.zone && !safeLower(`${g.zone} ${g.neighborhood}`).includes(filters.zone)) return false;
            if (filters.hideFull && g.is_full) return false;
            if (filters.onlyEligible && !g.eligible) return false;

            return true;
        });

        filtered.sort((a, b) => {
            switch (filters.sort) {
                case "oldest":
                    return a.created - b.created;
                case "members_desc":
                    return b.members - a.members;
                case "members_asc":
                    return a.members - b.members;
                case "newest":
                default:
                    return b.created - a.created;
            }
        });

        return filtered;
    }

    function renderGroups(groups) {
        let filteredGroups = applyFilters(groups);
        let recommendationHTML = buildRecommendationBanner(filteredGroups);
        let hotHTML = "";
        let allHTML = "";

        filteredGroups.forEach(g => {
            let invasionHTML = "";

            if (g.invasion) {
                invasionHTML = `
                    <p class="invasion">
                        ⚠ ${g.invasion.cog} invasion (${g.invasion.quantity})${g.invasion.mega ? " • Mega" : ""}
                    </p>
                `;
            }

            let notesHTML = g.notes ? `<p><strong>Notes:</strong> ${g.notes}</p>` : "";
            let hot = isHotGroup(g);

            let card = `
                <div class="group-card ${g.eligible ? '' : 'not-eligible'} ${hot ? 'hot-group' : ''}">
                    <h4>${hot ? '🔥 HOT: ' : ''}${g.title}</h4>
                    <p>Type: ${g.type_label || formatGroupType(g.type)}</p>
                    <p>District: ${g.district || 'Unknown'}</p>
                    <p>Neighborhood: ${g.neighborhood || 'Unknown'}</p>
                    <p>Zone: ${g.zone || 'Unknown'}</p>
                    ${invasionHTML}
                    <p>Laff Req: ${g.laff}</p>
                    <p>Members: ${g.members}/${g.max_members}</p>
                    ${notesHTML}
                    ${
                        g.is_full
                            ? `<span class="blocked">Group Full</span>`
                            : g.eligible
                                ? `<button class="join-group" data-id="${g.id}">Join</button>`
                                : `<span class="blocked">Not Eligible</span>`
                    }
                </div>
            `;

            if (hot) hotHTML += card;
            else allHTML += card;
        });

        $("#group-list").html(`
            ${recommendationHTML}
            ${hotHTML ? `<h3>🔥 Hot Groups</h3>${hotHTML}` : ''}
            <h3>All Groups</h3>
            ${allHTML || '<p>No groups match your current filters.</p>'}
        `);
    }

    function loadGroups(){
        $.post(ToonSync.ajax_url, {
            action: "get_groups"
        }, function(res){
            if (!res.success || !Array.isArray(res.data)) {
                $("#group-list").html("<p>Could not load groups.</p>");
                return;
            }

            renderGroups(res.data);
        });
    }

    function loadSavedToons() {
        $.post(ToonSync.ajax_url, {
            action: "toonsync_get"
        }, function(res){
            if (res.success && res.data && Array.isArray(res.data.toons)) {
                syncedToons = res.data.toons;
                activeToonIndex = parseInt(res.data.active_index || 0, 10) || 0;
                renderToons(syncedToons);
            }
        });
    }

    $("#toonsync-btn").click(async function(){
        $("#toonsync-status").text("Syncing Toons...");

        let toons = await fetchToons();

        if (!toons.length) {
            $("#toonsync-status").text("❌ No Toons detected. Is the game running?");
            return;
        }

        syncedToons = toons;
        if (!syncedToons[activeToonIndex]) activeToonIndex = 0;

        $.post(ToonSync.ajax_url, {
            action: "toonsync_save",
            nonce: ToonSync.nonce,
            data: JSON.stringify(toons)
        }, function(res){
            if (res.success) {
                $("#toonsync-status").text(`✅ Synced ${toons.length} Toon(s)!`);
                renderToons(toons);
                loadGroups();
            } else {
                $("#toonsync-status").text("❌ Sync failed.");
            }
        });
    });

    $(document).on("change", "#active-toon-select", function(){
        let index = parseInt($(this).val(), 10) || 0;

        $.post(ToonSync.ajax_url, {
            action: "toonsync_set_active",
            nonce: ToonSync.nonce,
            index: index
        }, function(res){
            if (res.success) {
                activeToonIndex = index;
                renderToons(syncedToons);
                loadGroups();
            }
        });
    });

    $(document).on("change", "#create-group-type", function(){
        updateDefaultMaxMembers();
    });

    $(document).on("submit", "#create-group-form", function(e){
        e.preventDefault();

        $("#create-group-status").text("Creating group...");

        $.post(ToonSync.ajax_url, {
            action: "create_group",
            nonce: ToonSync.nonce,
            type: $("#create-group-type").val(),
            group_title: $("#create-group-title").val(),
            district: $("#create-group-district").val(),
            neighborhood: $("#create-group-neighborhood").val(),
            zone: $("#create-group-zone").val(),
            laff: $("#create-group-laff").val(),
            max_members: $("#create-group-max-members").val(),
            notes: $("#create-group-notes").val()
        }, function(res){
            if (res.success) {
                $("#create-group-status").text("✅ Group created!");
                $("#create-group-title").val("");
                $("#create-group-notes").val("");
                loadGroups();
            } else {
                $("#create-group-status").text("❌ " + (res.data || "Could not create group."));
            }
        });
    });

    $(document).on("click", ".join-group", function(){
        let id = $(this).data("id");

        $.post(ToonSync.ajax_url, {
            action: "join_group",
            nonce: ToonSync.nonce,
            group_id: id
        }, function(res){
            if (!res.success) {
                alert(res.data || "Could not join group.");
            }
            loadGroups();
        });
    });

    $(document).on("input change", "#filter-search, #filter-type, #filter-hide-type, #filter-district, #filter-zone, #filter-hide-full, #filter-only-eligible, #filter-sort", function(){
        loadGroups();
    });

    loadSavedToons();
    loadGroups();
    setInterval(loadGroups, 5000);

});