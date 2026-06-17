
(function () {
  "use strict";

  const form = document.getElementById('vitalsForm');
  const beginBtn = document.getElementById('beginBtn');
  const restartBtn = document.getElementById('restartBtn');
  const stressSlider = document.getElementById('stressSlider');
  const stressVal = document.getElementById('stressVal');
  const hrLive = document.getElementById('hrLive');

  // ---- ambient hero readout ----
  let hr = 64;
  setInterval(() => {
    hr = 60 + Math.floor(Math.random() * 14);
    hrLive.textContent = hr + ' BPM';
  }, 1400);

  stressSlider.addEventListener('input', () => {
    stressVal.textContent = stressSlider.value;
  });

  beginBtn.addEventListener('click', () => {
    document.getElementById('intake').scrollIntoView({ behavior: 'smooth' });
  });

  restartBtn.addEventListener('click', () => {
    document.getElementById('verdict').classList.remove('is-visible');
    document.getElementById('dietSection').classList.remove('is-visible');
    document.getElementById('timetableSection').classList.remove('is-visible');
    form.reset();
    stressSlider.value = 5;
    stressVal.textContent = '5';
    document.getElementById('intake').scrollIntoView({ behavior: 'smooth' });
  });

  // ============================================================
  // SCORING ENGINE
  // Produces a 0-100 wellness score from self-reported inputs.
  // This is a heuristic wellness estimate, not a medical diagnosis.
  // ============================================================
  function computeScore(d) {
    let score = 100;
    const flags = [];

    // BMI
    const heightM = d.height / 100;
    const bmi = d.weight / (heightM * heightM);
    let bmiCat = 'NORMAL';
    if (bmi < 18.5) { score -= 12; bmiCat = 'UNDERWEIGHT'; flags.push('bmi'); }
    else if (bmi < 25) { bmiCat = 'NORMAL'; }
    else if (bmi < 30) { score -= 14; bmiCat = 'OVERWEIGHT'; flags.push('bmi'); }
    else { score -= 26; bmiCat = 'OBESE'; flags.push('bmi'); }

    // Sleep
    let sleepCat = 'ADEQUATE';
    if (d.sleep < 5) { score -= 22; sleepCat = 'SEVERELY DEFICIENT'; flags.push('sleep'); }
    else if (d.sleep < 6.5) { score -= 12; sleepCat = 'DEFICIENT'; flags.push('sleep'); }
    else if (d.sleep > 9.5) { score -= 6; sleepCat = 'EXCESSIVE'; flags.push('sleep'); }
    else { sleepCat = 'ADEQUATE'; }

    // Exercise
    let exCat = 'ACTIVE';
    if (d.exercise === 0) { score -= 20; exCat = 'SEDENTARY'; flags.push('exercise'); }
    else if (d.exercise <= 2) { score -= 10; exCat = 'LOW ACTIVITY'; flags.push('exercise'); }
    else if (d.exercise <= 4) { exCat = 'MODERATE'; }
    else { exCat = 'ACTIVE'; }

    // Water
    let waterCat = 'SUFFICIENT';
    if (d.water < 4) { score -= 8; waterCat = 'LOW'; flags.push('water'); }
    else if (d.water < 6) { score -= 3; waterCat = 'BORDERLINE'; }
    else { waterCat = 'SUFFICIENT'; }

    // Screen time
    if (d.screen > 10) { score -= 8; flags.push('screen'); }
    else if (d.screen > 7) { score -= 4; flags.push('screen'); }

    // Smoking
    if (d.smoke === 'yes') { score -= 20; flags.push('smoke'); }
    else if (d.smoke === 'occasional') { score -= 8; flags.push('smoke'); }

    // Alcohol
    if (d.alcohol === 'frequent') { score -= 14; flags.push('alcohol'); }
    else if (d.alcohol === 'occasional') { score -= 4; }

    // Junk food
    let junkCat = 'CONTROLLED';
    if (d.junk >= 14) { score -= 16; junkCat = 'EXCESSIVE'; flags.push('junk'); }
    else if (d.junk >= 7) { score -= 8; junkCat = 'ELEVATED'; flags.push('junk'); }
    else { junkCat = 'CONTROLLED'; }

    // Stress
    let stressCat = 'MANAGED';
    if (d.stress >= 8) { score -= 14; stressCat = 'HIGH'; flags.push('stress'); }
    else if (d.stress >= 5) { score -= 5; stressCat = 'MODERATE'; }
    else { stressCat = 'MANAGED'; }

    // Age adjustment — slight leniency for sleep/exercise targets at extremes
    score = Math.max(2, Math.min(100, Math.round(score)));

    return { score, bmi, bmiCat, sleepCat, exCat, waterCat, junkCat, stressCat, flags };
  }

  function verdictBand(score) {
    if (score >= 85) return { label: 'OPTIMAL', tone: 'low' };
    if (score >= 70) return { label: 'STABLE', tone: 'low' };
    if (score >= 50) return { label: 'AT RISK', tone: 'mid' };
    if (score >= 30) return { label: 'CRITICAL', tone: 'high' };
    return { label: 'EMERGENCY', tone: 'high' };
  }

  function summaryText(d, r, band) {
    const lines = [];
    lines.push(`Subject presents a condition score of ${r.score} out of 100, classified ${band.label}.`);

    if (r.flags.includes('bmi')) {
      lines.push(`Body mass index reads ${r.bmi.toFixed(1)}, placing you in the ${r.bmiCat.toLowerCase()} range.`);
    } else {
      lines.push(`Body mass index reads ${r.bmi.toFixed(1)}, within normal range.`);
    }

    if (r.flags.includes('sleep')) {
      lines.push(`Sleep at ${d.sleep}h/night is ${r.sleepCat.toLowerCase()} — this alone degrades recovery, focus, and metabolic health.`);
    } else {
      lines.push(`Sleep duration is adequate.`);
    }

    if (r.flags.includes('exercise')) {
      lines.push(`Movement is ${r.exCat.toLowerCase()} at ${d.exercise} session(s) per week.`);
    }
    if (r.flags.includes('junk')) {
      lines.push(`Processed food intake is ${r.junkCat.toLowerCase()} at ${d.junk} meals/week.`);
    }
    if (r.flags.includes('smoke')) lines.push(`Smoking status is flagged as a primary risk factor.`);
    if (r.flags.includes('alcohol')) lines.push(`Alcohol frequency is flagged.`);
    if (r.flags.includes('stress')) lines.push(`Self-rated stress is ${r.stressCat.toLowerCase()}.`);

    return lines.join(' ');
  }

  // ============================================================
  // DIET PLAN GENERATION
  // ============================================================
  function buildDiet(d, r) {
    const eat = new Set();
    const avoid = new Set();

    // base recommendations
    eat.add('Leafy greens — spinach, kale, methi (1–2 cups daily)');
    eat.add('Whole grains — oats, brown rice, whole wheat roti');
    eat.add('Lean protein — eggs, dal, paneer, grilled chicken or fish');
    eat.add('Nuts & seeds — almonds, walnuts, flaxseed (small handful)');
    eat.add('Fresh seasonal fruit, 2 servings/day');
    eat.add('Curd / yoghurt for gut health');

    avoid.add('Deep-fried snacks (samosa, pakora, chips)');
    avoid.add('Sugary drinks & packaged juices');
    avoid.add('Refined white bread / maida-based items');

    if (r.bmiCat === 'OBESE' || r.bmiCat === 'OVERWEIGHT') {
      eat.add('High-fibre vegetables to extend satiety (broccoli, beans, gourd)');
      avoid.add('Rice/roti portions beyond fist-size at one sitting');
      avoid.add('Late-night carbohydrate-heavy meals');
    }
    if (r.bmiCat === 'UNDERWEIGHT') {
      eat.add('Calorie-dense additions — peanut butter, banana, full-fat milk');
      eat.add('Extra protein serving at each meal to support mass gain');
      avoid.delete('Rice/roti portions beyond fist-size at one sitting');
    }
    if (r.flags.includes('junk')) {
      avoid.add('Ready-to-eat / instant packaged meals');
      avoid.add('Sweetened bakery items (cakes, pastries, biscuits)');
    }
    if (d.alcohol !== 'no') {
      avoid.add('Alcohol on consecutive days — cap at 1–2 units, 2x/week max');
    }
    if (d.smoke !== 'no') {
      eat.add('Vitamin C-rich fruit (citrus, amla) to offset oxidative stress from smoking');
    }
    if (r.flags.includes('stress')) {
      eat.add('Magnesium-rich foods — dark chocolate (small amount), bananas, seeds');
      avoid.add('Excess caffeine after 3 PM');
    }
    if (r.flags.includes('water')) {
      eat.add(`Raise water intake from ${d.water} to 8+ glasses/day — set hourly reminders`);
    }

    // macro targets — simple Mifflin-St Jeor estimate
    const heightM = d.height / 100;
    const isMale = d.sex === 'male';
    let bmr;
    if (isMale) bmr = 10 * d.weight + 6.25 * d.height - 5 * d.age + 5;
    else bmr = 10 * d.weight + 6.25 * d.height - 5 * d.age - 161;

    const activityMult = d.exercise === 0 ? 1.2 : d.exercise <= 2 ? 1.35 : d.exercise <= 4 ? 1.5 : 1.65;
    let calories = Math.round(bmr * activityMult);
    if (r.bmiCat === 'OBESE' || r.bmiCat === 'OVERWEIGHT') calories -= 300;
    if (r.bmiCat === 'UNDERWEIGHT') calories += 300;

    const protein = Math.round(d.weight * 1.6);
    const water = Math.max(8, d.water + (r.flags.includes('water') ? 4 : 0));

    return {
      eat: Array.from(eat),
      avoid: Array.from(avoid),
      macros: [
        { num: calories, tag: 'KCAL / DAY TARGET' },
        { num: protein + 'g', tag: 'PROTEIN / DAY' },
        { num: water, tag: 'GLASSES WATER' },
        { num: '< ' + (r.flags.includes('junk') ? 3 : 5), tag: 'JUNK MEALS / WK' },
      ]
    };
  }

  // ============================================================
  // TIMETABLE GENERATION
  // ============================================================
  function buildTimetable(d, r) {
    const wakeHour = 6;
    const sleepTarget = Math.max(7, Math.min(9, d.sleep < 7 ? 7.5 : d.sleep));
    const bedHour = (wakeHour - sleepTarget + 24) % 24;

    function fmt(h) {
      const hh = Math.floor(h);
      const mm = Math.round((h - hh) * 60);
      const period = hh >= 12 ? 'PM' : 'AM';
      let display = hh % 12;
      if (display === 0) display = 12;
      return `${display}:${mm.toString().padStart(2, '0')} ${period}`;
    }

    const exerciseHour = d.screen > 8 ? 7 : 6.5;
    const rows = [
      { time: fmt(bedHour), tag: 'sleep', label: `Lights out. Target ${sleepTarget}h sleep — no screens 30 min prior.` },
      { time: fmt(wakeHour), tag: 'sleep', label: 'Wake. 1 glass of water immediately on rising.' },
      { time: fmt(exerciseHour), tag: 'move', label: r.exCat === 'SEDENTARY' ? '20 min brisk walk — start small, build consistency.' : '30–40 min exercise session (cardio + light strength).' },
      { time: fmt(8), tag: 'eat', label: 'Breakfast — protein + whole grain, avoid sugar-heavy items.' },
      { time: fmt(11), tag: 'eat', label: 'Mid-morning — fruit or nuts if hungry, not packaged snacks.' },
      { time: fmt(13.5), tag: 'eat', label: 'Lunch — balanced plate: half vegetables, quarter protein, quarter grain.' },
      { time: fmt(16.5), tag: 'eat', label: 'Evening tea/snack — herbal tea, roasted chana, avoid fried items.' },
      { time: fmt(19.5), tag: 'eat', label: 'Dinner — light, finished at least 2–3h before bed.' },
      { time: fmt(21), tag: 'sleep', label: 'Wind-down — dim lights, no caffeine, journaling or light reading.' },
    ];

    if (d.exercise >= 5) {
      rows.splice(2, 1, { time: fmt(exerciseHour), tag: 'move', label: '40–50 min session — alternate strength and cardio days, include 1 rest day.' });
    }
    if (r.flags.includes('stress')) {
      rows.splice(7, 0, { time: fmt(18.5), tag: 'move', label: '10 min breathing or stretching to offset elevated stress.' });
    }

    // sort by actual time of day for display (bed time may be after midnight conceptually but shown first as it's the constraint)
    return rows;
  }

  // ============================================================
  // RENDER
  // ============================================================
  function render(d, r) {
    const band = verdictBand(r.score);
    document.getElementById('verdictStamp').textContent = band.label;
    document.getElementById('verdictStamp').style.color =
      band.tone === 'low' ? 'var(--ok)' : band.tone === 'mid' ? '#e0a93a' : 'var(--signal)';
    document.getElementById('verdictStamp').style.borderColor =
      band.tone === 'low' ? 'var(--ok)' : band.tone === 'mid' ? '#e0a93a' : 'var(--signal)';

    document.getElementById('scoreNum').textContent = r.score;
    document.getElementById('subjectId').textContent = '#' + Math.floor(100000 + Math.random() * 899999);
    document.getElementById('verdictSummary').textContent = summaryText(d, r, band);

    requestAnimationFrame(() => {
      document.getElementById('meterFill').style.width = r.score + '%';
    });

    const metricGrid = document.getElementById('metricGrid');
    const metrics = [
      { label: 'BMI', value: `${r.bmi.toFixed(1)} · ${r.bmiCat}`, flag: r.flags.includes('bmi') },
      { label: 'SLEEP', value: `${d.sleep}h · ${r.sleepCat}`, flag: r.flags.includes('sleep') },
      { label: 'ACTIVITY', value: `${d.exercise}/wk · ${r.exCat}`, flag: r.flags.includes('exercise') },
      { label: 'HYDRATION', value: `${d.water} gl · ${r.waterCat}`, flag: r.flags.includes('water') },
      { label: 'DIET QUALITY', value: r.junkCat, flag: r.flags.includes('junk') },
      { label: 'STRESS', value: r.stressCat, flag: r.flags.includes('stress') },
    ];
    metricGrid.innerHTML = metrics.map(m => `
      <div class="metric-cell ${m.flag ? 'flag' : ''}">
        <span class="m-label">${m.label}</span>
        <span class="m-value">${m.value}</span>
      </div>
    `).join('');

    const diet = buildDiet(d, r);
    document.getElementById('eatList').innerHTML = diet.eat.map(i => `<li>${i}</li>`).join('');
    document.getElementById('avoidList').innerHTML = diet.avoid.map(i => `<li>${i}</li>`).join('');
    document.getElementById('macroRow').innerHTML = diet.macros.map(m => `
      <div class="macro-cell"><span class="m-num">${m.num}</span><span class="m-tag">${m.tag}</span></div>
    `).join('');

    const tt = buildTimetable(d, r);
    document.getElementById('timetable').innerHTML = tt.map(row => `
      <div class="tt-row">
        <div class="tt-time">${row.time}</div>
        <div class="tt-activity"><span class="tt-tag ${row.tag}">${row.tag.toUpperCase()}</span>${row.label}</div>
      </div>
    `).join('');

    document.getElementById('verdict').classList.add('is-visible');
    document.getElementById('dietSection').classList.add('is-visible');
    document.getElementById('timetableSection').classList.add('is-visible');

    document.getElementById('verdict').scrollIntoView({ behavior: 'smooth' });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const d = {
      age: Number(fd.get('age')),
      sex: fd.get('sex'),
      height: Number(fd.get('height')),
      weight: Number(fd.get('weight')),
      sleep: Number(fd.get('sleep')),
      exercise: Number(fd.get('exercise')),
      water: Number(fd.get('water')),
      screen: Number(fd.get('screen')),
      smoke: fd.get('smoke'),
      alcohol: fd.get('alcohol'),
      junk: Number(fd.get('junk')),
      stress: Number(fd.get('stress')),
    };
    const r = computeScore(d);
    render(d, r);
  });

  // ---- subtle scroll parallax for the orb ----
  const orbScene = document.querySelector('.orb-scene');
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const tilt = Math.min(40, y * 0.04);
    if (orbScene) orbScene.style.transform = `rotateX(${tilt}deg) translateY(${Math.min(60, y * 0.08)}px)`;
  }, { passive: true });

})();
