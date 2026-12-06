/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Resume Parser, Regional Converter, and AI Enhancement Service for EduBridge
 */

import {
  CVRegionPattern,
  EnhancedResumeData,
  ResumeExperience,
  AIEnhancementSuggestion,
  CVAuditMetrics,
  PhotoPosition,
  PhotoShape
} from '../types/career';
import { ResumeData } from '../types';

export class ResumeEnhancementService {
  /**
   * Strips leading bullet markers, Word Wingdings/Symbol Private Use Area glyphs,
   * geometric dingbats, and stray pictographs/icons from extracted CV lines.
   */
  public static sanitizeBulletText(raw: string): string {
    return String(raw || '')
      // Remove invisible/replacement chars and Wingdings/Symbol PUA glyphs anywhere in line
      .replace(/[\uE000-\uF8FF\uFFFD\u200B-\u200D\uFEFF]/g, '')
      // Strip leading bullet symbols, geometric shapes, dingbats, arrows, pictographs & list prefixes
      .replace(/^[\s\-–—•‣⁃∙·*●◦○▪▫■□▸▹►▻➤➢➣➔➜➝➞➟➠➡✓✔✗✘>\u25A0-\u27BF\uFE00-\uFE0F\u{1F000}-\u{1FAFF}]+/gu, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  /**
   * Converts existing basic ResumeData into EnhancedResumeData with full regional fields.
   */
  public static initializeEnhancedResume(
    base: ResumeData,
    activeUser?: { id?: string; name?: string; email?: string; cohort?: string } | null
  ): EnhancedResumeData {
    const activeName = activeUser?.name?.trim() || '';
    const isDifferentOwner =
      Boolean(activeName) &&
      Boolean(base?.fullName) &&
      base.fullName.trim().toLowerCase() !== activeName.toLowerCase();

    const ownerName = activeName || base.fullName || 'EduBridge Learner';
    const ownerEmail = activeUser?.email?.trim() || '';

    if (isDifferentOwner) {
      return {
        fullName: ownerName,
        headline: '',
        email: ownerEmail,
        phone: '',
        location: '',
        nationality: '',
        visaStatus: '',
        linkedin: '',
        github: '',
        portfolioUrl: '',
        summary: '',
        targetRegion: 'UK',
        photoUrl: '',
        showPhoto: false,
        photoPosition: 'top-right',
        photoShape: 'circle',
        skills: [],
        experiences: [],
        education: [],
        projects: [],
        languages: [],
        verifiedCertificates: [],
        referencesStatement: 'References and verified credentials available upon request.'
      };
    }

    return {
      fullName: ownerName,
      headline: base.headline || '',
      email: ownerEmail,
      phone: '',
      location: '',
      nationality: '',
      visaStatus: '',
      linkedin: '',
      github: '',
      portfolioUrl: '',
      summary: base.summary || '',
      targetRegion: 'UK',
      photoUrl: '',
      showPhoto: false,
      photoPosition: 'top-right',
      photoShape: 'circle',
      skills: base.skills || [],
      experiences: (base.experiences || []).map((exp) => ({
        role: exp.role,
        company: exp.company,
        location: '',
        period: exp.period,
        achievements: exp.achievements
      })),
      education: (base.education || []).map(ed => ({
        degree: ed.degree,
        institution: ed.institution,
        location: '',
        year: ed.year,
        honors: ''
      })),
      projects: [],
      languages: [
        { language: 'English', proficiency: 'Proficient', cefrLevel: 'C1' },
        { language: 'Second Language', proficiency: 'Conversational', cefrLevel: 'B1' }
      ],
      verifiedCertificates: base.verifiedCertificates || [],
      referencesStatement: 'References and verified credentials available upon request.'
    };
  }

  /**
   * Parses uploaded raw resume text or JSON into structured EnhancedResumeData.
   * Supports full ATS CV extraction across Name, Headline, Contact, Links, Summary,
   * Skills, Experience, Education, Projects, Certifications, and Languages.
   */
  public static parseUploadedResume(text: string, current: EnhancedResumeData): EnhancedResumeData {
    const cleanText = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!cleanText) return current;

    // 1. Try JSON parsing
    try {
      const parsed = JSON.parse(cleanText);
      if (parsed && typeof parsed === 'object' && (parsed.fullName || parsed.name || parsed.skills || parsed.experiences)) {
        return {
          ...current,
          fullName: parsed.fullName || parsed.name || current.fullName,
          headline: parsed.headline || parsed.title || parsed.role || current.headline,
          email: parsed.email || current.email,
          phone: parsed.phone || current.phone,
          location: parsed.location || current.location,
          nationality: parsed.nationality || current.nationality,
          visaStatus: parsed.visaStatus || current.visaStatus,
          linkedin: parsed.linkedin || current.linkedin,
          github: parsed.github || current.github,
          portfolioUrl: parsed.portfolioUrl || parsed.website || current.portfolioUrl,
          summary: parsed.summary || parsed.about || current.summary,
          skills: Array.isArray(parsed.skills) ? parsed.skills : current.skills,
          experiences: Array.isArray(parsed.experiences) ? parsed.experiences : current.experiences,
          education: Array.isArray(parsed.education) ? parsed.education : current.education,
          projects: Array.isArray(parsed.projects) ? parsed.projects : current.projects,
          languages: Array.isArray(parsed.languages) ? parsed.languages : current.languages,
          verifiedCertificates: Array.isArray(parsed.verifiedCertificates) ? parsed.verifiedCertificates : current.verifiedCertificates
        };
      }
    } catch {
      // Continue to structured plain-text / CV heuristic parser
    }

    const lines = cleanText
      .split('\n')
      .map((l) => l.replace(/\t+/g, ' | ').replace(/\s{2,}/g, ' ').trim())
      .filter(Boolean);
    if (lines.length === 0) return current;

    const extracted: Partial<EnhancedResumeData> = {};

    type SectionKey =
      | 'header'
      | 'summary'
      | 'skills'
      | 'experience'
      | 'education'
      | 'projects'
      | 'certifications'
      | 'languages'
      | 'references';

    const detectSectionHeader = (line: string): { key: SectionKey; inlineRest: string } | null => {
      const stripped = line
        .replace(/^[#*_=\-•▪●]+\s*/, '')
        .replace(/[*_=]+$/, '')
        .trim();
      const match = stripped.match(/^([A-Za-z &/+\-]{3,42}?)(?:\s*:\s*(.*))?$/);
      if (!match) return null;
      const heading = match[1].trim().toLowerCase();
      const inlineRest = (match[2] || '').trim();
      // Only treat as header if the line is short or explicitly followed by colon
      if (!inlineRest && stripped.length > 45) return null;

      if (/^(professional summary|executive summary|career summary|career objective|summary|profile|professional profile|about me|about|objective)$/.test(heading)) {
        return { key: 'summary', inlineRest };
      }
      if (/^(skills|technical skills|core competencies|competencies|key skills|skills & competencies|technologies|tools & technologies|areas of expertise|expertise|skill set)$/.test(heading)) {
        return { key: 'skills', inlineRest };
      }
      if (/^(experience|work experience|professional experience|employment history|employment|career history|work history|relevant experience)$/.test(heading)) {
        return { key: 'experience', inlineRest };
      }
      if (/^(education|academic background|academic qualifications|qualifications|education & training|educational background|degrees)$/.test(heading)) {
        return { key: 'education', inlineRest };
      }
      if (/^(projects|key projects|selected projects|personal projects|academic projects|portfolio projects)$/.test(heading)) {
        return { key: 'projects', inlineRest };
      }
      if (/^(certifications|certificates|licenses & certifications|licenses|courses & certifications|credentials|awards & certifications|honors & awards)$/.test(heading)) {
        return { key: 'certifications', inlineRest };
      }
      if (/^(languages|language proficiency|spoken languages)$/.test(heading)) {
        return { key: 'languages', inlineRest };
      }
      if (/^(references|referees)$/.test(heading)) {
        return { key: 'references', inlineRest };
      }
      return null;
    };

    const sections: Record<SectionKey, string[]> = {
      header: [],
      summary: [],
      skills: [],
      experience: [],
      education: [],
      projects: [],
      certifications: [],
      languages: [],
      references: []
    };

    let activeSection: SectionKey = 'header';
    for (const line of lines) {
      const hdr = detectSectionHeader(line);
      if (hdr) {
        activeSection = hdr.key;
        if (hdr.inlineRest) {
          sections[activeSection].push(hdr.inlineRest);
        }
        continue;
      }
      sections[activeSection].push(line);
    }

    // --- Contact & Identity Extraction (full text + header block) ---
    const emailMatch = cleanText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (emailMatch) extracted.email = emailMatch[0];

    const phoneMatch = cleanText.match(/(?:\+?\d{1,4}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{2,4}[\s.-]\d{3,4}[\s.-]?\d{3,4}/);
    if (phoneMatch && phoneMatch[0].replace(/\D/g, '').length >= 8) {
      extracted.phone = phoneMatch[0].trim();
    }

    const linkedinMatch = cleanText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9._%-]+/i);
    if (linkedinMatch) extracted.linkedin = linkedinMatch[0].replace(/^https?:\/\//i, '');

    const githubMatch = cleanText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9._-]+/i);
    if (githubMatch) extracted.github = githubMatch[0].replace(/^https?:\/\//i, '');

    const portfolioMatch = cleanText.match(/https?:\/\/(?!(?:www\.)?(?:linkedin|github)\.com)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s|,]*)?/i);
    if (portfolioMatch) extracted.portfolioUrl = portfolioMatch[0];

    const nationalityMatch = cleanText.match(/nationality\s*[:\-]\s*([A-Za-z ]{2,40})/i);
    if (nationalityMatch) extracted.nationality = nationalityMatch[1].trim();

    const visaMatch = cleanText.match(/visa(?:\s*status)?\s*[:\-]\s*([A-Za-z0-9 /()-]{2,50})/i);
    if (visaMatch) extracted.visaStatus = visaMatch[1].trim();

    // Parse header lines for Full Name, Headline/Role, Location, and unheaded summary
    const headerLines = sections.header.length > 0 ? sections.header : lines.slice(0, 6);
    const isContactLine = (l: string) =>
      /@/.test(l) ||
      /linkedin\.com|github\.com|https?:\/\//i.test(l) ||
      /(?:\+?\d{1,4}[\s.-]?)?\(?\d{2,4}\)?[\s.-]\d{3,4}[\s.-]?\d{3,4}/.test(l);

    const nonContactHeader: string[] = [];
    for (const hl of headerLines) {
      if (/^(name|full name)\s*:/i.test(hl)) {
        extracted.fullName = hl.replace(/^(name|full name)\s*:\s*/i, '').trim();
        continue;
      }
      if (/^(headline|title|role|position)\s*:/i.test(hl)) {
        extracted.headline = hl.replace(/^(headline|title|role|position)\s*:\s*/i, '').trim();
        continue;
      }
      if (/^(location|address|city)\s*:/i.test(hl)) {
        extracted.location = hl.replace(/^(location|address|city)\s*:\s*/i, '').trim();
        continue;
      }
      if (isContactLine(hl)) {
        // Check if location is embedded in a pipe-separated contact bar
        if (!extracted.location && hl.includes('|')) {
          const parts = hl.split('|').map((p) => p.trim()).filter(Boolean);
          const locPart = parts.find(
            (p) => !isContactLine(p) && /^[A-Za-z .'-]+,\s*[A-Za-z .'-]+$/.test(p) && p.length <= 50
          );
          if (locPart) extracted.location = locPart;
        }
        continue;
      }
      nonContactHeader.push(hl);
    }

    if (!extracted.fullName && nonContactHeader[0]) {
      const firstCandidate = nonContactHeader[0].split('|')[0].trim();
      if (firstCandidate.length <= 55 && firstCandidate.split(/\s+/).length <= 5) {
        extracted.fullName = firstCandidate;
      }
    }

    const remainingHeader = nonContactHeader.filter((l) => l !== extracted.fullName);
    for (const hl of remainingHeader) {
      if (!extracted.location && /^[A-Za-z .'-]+,\s*[A-Za-z .'-]+$/.test(hl) && hl.length <= 55) {
        extracted.location = hl;
      } else if (!extracted.headline && hl.length <= 100 && !/[.!?]$/.test(hl)) {
        extracted.headline = hl;
      } else if (sections.summary.length === 0 && hl.length > 45) {
        sections.summary.push(hl);
      }
    }

    // --- Summary ---
    if (sections.summary.length > 0) {
      extracted.summary = sections.summary.join(' ').replace(/\s{2,}/g, ' ').trim();
    }

    // --- Skills (supports single-line, multi-line, bulleted, and "Category: a, b, c" lines) ---
    if (sections.skills.length > 0) {
      const skillSet = new Set<string>();
      for (const sLine of sections.skills) {
        const cleanedLine = ResumeEnhancementService.sanitizeBulletText(sLine)
          .replace(/^[A-Za-z0-9 &/+()-]{2,28}:\s*/, '');
        const tokens = cleanedLine
          .split(/[,•|·;▪●]+/)
          .map((s) => ResumeEnhancementService.sanitizeBulletText(s))
          .filter((s) => s.length >= 2 && s.length <= 48 && !/^\d+$/.test(s));
        for (const t of tokens) skillSet.add(t);
      }
      if (skillSet.size > 0) {
        extracted.skills = Array.from(skillSet);
      }
    }

    // --- Date-range helper for Experience & Education ---
    const dateRangeRegex =
      /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{1,2}\/\d{4}|\b(?:19|20)\d{2}\b)\s*(?:[-–—]|to)\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{1,2}\/\d{4}|\b(?:19|20)\d{2}\b|Present|Current|Now)/i;

    const isBulletLine = (l: string) =>
      /^[\s]*[\-–—•‣⁃∙·*●◦○▪▫■□▸▹►▻➤➢➣✓✔✗✘>\u25A0-\u27BF\uE000-\uF8FF\u{1F000}-\u{1FAFF}]+/u.test(l) ||
      /^\d+\.\s+/.test(l);

    // --- Experience ---
    if (sections.experience.length > 0) {
      const parsedExperiences: ResumeExperience[] = [];
      let currentExp: ResumeExperience | null = null;

      const pushCurrent = () => {
        if (currentExp && (currentExp.role || currentExp.company)) {
          parsedExperiences.push(currentExp);
        }
        currentExp = null;
      };

      for (let i = 0; i < sections.experience.length; i++) {
        const el = sections.experience[i];

        if (isBulletLine(el)) {
          const bullet = ResumeEnhancementService.sanitizeBulletText(el.replace(/^\d+\.\s*/, ''));
          if (currentExp && bullet) {
            currentExp.achievements.push(bullet);
          } else if (bullet) {
            currentExp = { role: 'Professional Role', company: 'Organization', period: 'Recent', achievements: [bullet] };
          }
          continue;
        }

        const dateMatch = el.match(dateRangeRegex);
        const parenPeriod = el.match(/\(([^)]*(?:\d{4}|Present|Current)[^)]*)\)/i);
        const hasAt = /\s+at\s+/i.test(el);
        const hasSep = /\s+(?:\||—|–|-)\s+/.test(el);

        // Case 1: Line has explicit separator ("Role at Company (2021 - Present)", "Role | Company | 2021 - 2023", "Role — Company")
        if (hasAt || hasSep || parenPeriod || dateMatch) {
          // If currentExp exists with NO company yet and this line looks like "Company · Period" or pure date/company metadata
          if (
            currentExp &&
            currentExp.company === 'Organization' &&
            currentExp.achievements.length === 0 &&
            !hasAt &&
            (dateMatch || el.length < 75)
          ) {
            const periodStr = (parenPeriod?.[1] || dateMatch?.[0] || '').trim();
            const companyStr = el
              .replace(parenPeriod?.[0] || '', '')
              .replace(dateMatch?.[0] || '', '')
              .replace(/^[\s|•·—–,-]+|[\s|•·—–,-]+$/g, '')
              .trim();
            if (companyStr) currentExp.company = companyStr;
            if (periodStr) currentExp.period = periodStr;
            continue;
          }

          pushCurrent();
          let period = (parenPeriod?.[1] || dateMatch?.[0] || 'Recent').trim();
          let stripped = el;
          if (parenPeriod) stripped = stripped.replace(parenPeriod[0], '').trim();
          else if (dateMatch) stripped = stripped.replace(dateMatch[0], '').trim();
          stripped = stripped.replace(/^[\s|•·—–,-]+|[\s|•·—–,-]+$/g, '').trim();

          let role = stripped;
          let company = 'Organization';
          let location = '';

          if (/\s+at\s+/i.test(stripped)) {
            const parts = stripped.split(/\s+at\s+/i);
            role = parts[0].trim();
            company = parts.slice(1).join(' at ').trim();
          } else if (/\s*\|\s*/.test(stripped)) {
            const parts = stripped.split(/\s*\|\s*/).map((p) => p.trim()).filter(Boolean);
            role = parts[0] || stripped;
            company = parts[1] || 'Organization';
            if (parts[2]) location = parts[2];
          } else if (/\s+[—–-]\s+/.test(stripped)) {
            const parts = stripped.split(/\s+[—–-]\s+/).map((p) => p.trim()).filter(Boolean);
            role = parts[0] || stripped;
            company = parts[1] || 'Organization';
            if (parts[2]) location = parts[2];
          } else if (stripped.includes(',') && stripped.length < 90) {
            const parts = stripped.split(',').map((p) => p.trim()).filter(Boolean);
            role = parts[0] || stripped;
            company = parts[1] || 'Organization';
          }

          currentExp = {
            role: role || 'Professional Role',
            company: company || 'Organization',
            location,
            period,
            achievements: []
          };
          continue;
        }

        // Case 2: Short title line followed by a company/date line or bullets
        const nextLine = sections.experience[i + 1] || '';
        const looksLikeRoleTitle =
          el.length <= 75 &&
          !/[.!?]$/.test(el) &&
          (dateRangeRegex.test(nextLine) || isBulletLine(nextLine) || /\s+(?:\||—|–|-)\s+/.test(nextLine));

        if (looksLikeRoleTitle) {
          pushCurrent();
          currentExp = {
            role: el,
            company: 'Organization',
            location: '',
            period: 'Recent',
            achievements: []
          };
        } else if (currentExp) {
          currentExp.achievements.push(el);
        } else {
          currentExp = {
            role: el.slice(0, 80),
            company: 'Organization',
            period: 'Recent',
            achievements: []
          };
        }
      }

      pushCurrent();
      if (parsedExperiences.length > 0) {
        extracted.experiences = parsedExperiences;
      }
    }

    // --- Education ---
    if (sections.education.length > 0) {
      const parsedEducation: EnhancedResumeData['education'] = [];
      const degreeKeyword =
        /\b(b\.?s\.?c?|b\.?a\.?|b\.?tech|b\.?eng|bachelor|m\.?s\.?c?|m\.?a\.?|m\.?b\.?a|m\.?tech|master|ph\.?d|doctorate|diploma|associate|certificate|high school|a-levels|o-levels|gcse|fsc|matric|bs\s|ms\s|be\s)\b/i;
      const yearRegex = /\b(?:19|20)\d{2}(?:\s*[-–—]\s*(?:(?:19|20)\d{2}|Present|Current))?\b/i;

      let curEd: EnhancedResumeData['education'][number] | null = null;
      const pushEd = () => {
        if (curEd && (curEd.degree || curEd.institution)) {
          parsedEducation.push(curEd);
        }
        curEd = null;
      };

      for (const rawLine of sections.education) {
        const line = rawLine.replace(/^[-•*▪–—●◦○✓>]\s*/, '').trim();
        if (!line) continue;

        const yrMatch = line.match(yearRegex);
        const yearStr = yrMatch ? yrMatch[0].trim() : '';
        const withoutYear = yrMatch
          ? line.replace(yrMatch[0], '').replace(/[()]/g, '').replace(/^[\s|•·—–,-]+|[\s|•·—–,-]+$/g, '').trim()
          : line;

        const hasSep = /\s*(?:\||—|–| - | at |,)\s*/.test(withoutYear);

        if (hasSep) {
          pushEd();
          const parts = withoutYear
            .split(/\s*(?:\||—|–| - | at )\s*/i)
            .map((p) => p.trim())
            .filter(Boolean);
          let degree = parts[0] || withoutYear;
          let institution = parts[1] || '';
          let honors = parts[2] || '';

          if (!institution && withoutYear.includes(',')) {
            const cParts = withoutYear.split(',').map((p) => p.trim()).filter(Boolean);
            degree = cParts[0] || withoutYear;
            institution = cParts[1] || '';
            honors = cParts.slice(2).join(', ');
          }

          curEd = {
            degree: degree || 'Degree / Qualification',
            institution: institution || 'Academic Institution',
            location: '',
            year: yearStr || 'Completed',
            honors
          };
        } else if (curEd && (!curEd.institution || curEd.institution === 'Academic Institution') && !degreeKeyword.test(line)) {
          if (withoutYear) curEd.institution = withoutYear;
          if (yearStr && (!curEd.year || curEd.year === 'Completed')) curEd.year = yearStr;
        } else if (curEd && /(gpa|cgpa|grade|honors|honours|distinction|first class|cum laude)/i.test(line)) {
          curEd.honors = curEd.honors ? `${curEd.honors} · ${line}` : line;
        } else {
          pushEd();
          curEd = {
            degree: withoutYear || line,
            institution: 'Academic Institution',
            location: '',
            year: yearStr || 'Completed',
            honors: ''
          };
        }
      }
      pushEd();
      if (parsedEducation.length > 0) {
        extracted.education = parsedEducation;
      }
    }

    // --- Projects ---
    if (sections.projects.length > 0) {
      const parsedProjects: NonNullable<EnhancedResumeData['projects']> = [];
      let curProj: NonNullable<EnhancedResumeData['projects']>[number] | null = null;
      for (const pLine of sections.projects) {
        if (isBulletLine(pLine) && curProj) {
          const b = pLine.replace(/^(?:[-•*▪–—●◦○✓>]|\d+\.)\s*/, '').trim();
          curProj.description = curProj.description ? `${curProj.description} ${b}` : b;
        } else {
          if (curProj) parsedProjects.push(curProj);
          const parts = pLine.split(/\s*(?:\||—|–|:)\s*/);
          curProj = {
            title: (parts[0] || pLine).replace(/^[-•*]\s*/, '').trim(),
            description: parts.slice(1).join(' — ').trim(),
            techStack: []
          };
        }
      }
      if (curProj) parsedProjects.push(curProj);
      if (parsedProjects.length > 0) extracted.projects = parsedProjects;
    }

    // --- Certifications ---
    if (sections.certifications.length > 0) {
      const certs = sections.certifications
        .map((c) => c.replace(/^(?:[-•*▪–—●◦○✓>]|\d+\.)\s*/, '').trim())
        .filter((c) => c.length >= 3)
        .map((c, idx) => {
          const parts = c.split(/\s*(?:\||—|–|-|,)\s*/);
          return {
            title: parts[0] || c,
            issuer: parts[1] || 'Verified Credential',
            issuedDate: c.match(/\b(?:19|20)\d{2}\b/)?.[0] || 'Verified',
            credentialId: `CV-CERT-${idx + 1}`
          };
        });
      if (certs.length > 0) extracted.verifiedCertificates = certs;
    }

    // --- Languages ---
    if (sections.languages.length > 0) {
      const parsedLangs: NonNullable<EnhancedResumeData['languages']> = [];
      for (const lLine of sections.languages) {
        const chunks = lLine.replace(/^[-•*▪–—●◦○✓>]\s*/, '').split(/[,;|·]+/);
        for (const ch of chunks) {
          const item = ch.trim();
          if (!item) continue;
          const m = item.match(/^([A-Za-z ]+?)(?:\s*[-:(]\s*([A-Za-z0-9 +/]+)\)?)?$/);
          if (m && m[1].trim().length >= 2) {
            const prof = (m[2] || 'Proficient').trim();
            const cefrMatch = prof.match(/\b(A1|A2|B1|B2|C1|C2)\b/i);
            parsedLangs.push({
              language: m[1].trim(),
              proficiency: prof,
              cefrLevel: (cefrMatch ? cefrMatch[1].toUpperCase() : undefined) as any
            });
          }
        }
      }
      if (parsedLangs.length > 0) extracted.languages = parsedLangs;
    }

    return {
      ...current,
      ...extracted
    };
  }

  /**
   * Adapts resume formatting, labels, and spelling conventions to regional patterns.
   */
  public static adaptToRegion(resume: EnhancedResumeData, targetRegion: CVRegionPattern): EnhancedResumeData {
    const updated = { ...resume, targetRegion };

    switch (targetRegion) {
      case 'UK':
        // UK Standard: "Curriculum Vitae", British English (optimised, specialised), photo hidden by default
        updated.summary = this.convertToBritishEnglish(updated.summary);
        updated.referencesStatement = 'References and verified credential hashes available upon request.';
        break;

      case 'Europe':
        // Europe (Europass): CEFR language levels, driving license/citizenship clarity, photo optional/encouraged
        updated.showPhoto = true;
        updated.referencesStatement = 'Europass compliant dossier. Certified European reference framework.';
        break;

      case 'US':
        // US Standard: Strict anti-bias regulations strongly discourage photos on resumes
        updated.showPhoto = false;
        updated.summary = this.convertToAmericanEnglish(updated.summary);
        updated.referencesStatement = undefined; // US resumes omit "References upon request" to save space
        break;

      case 'Canada':
        // Canada: Clean achievement-driven structure, no photo
        updated.showPhoto = false;
        updated.referencesStatement = 'Available upon request.';
        break;

      case 'Gulf':
        // Gulf (UAE, KSA, Qatar): Professional portrait photo standard, nationality & visa status prominent
        updated.showPhoto = true;
        updated.referencesStatement = 'Verified references, educational attestations, and background checks available immediately.';
        break;

      case 'ModernTech':
        // Creative / Tech: Visual badges, GitHub & live links prominent, custom photo
        updated.showPhoto = true;
        updated.photoShape = 'rounded';
        break;
    }

    return updated;
  }

  /**
   * Generates AI audit score and targeted high-impact recommendations.
   */
  public static analyzeAndGenerateEnhancements(resume: EnhancedResumeData): {
    metrics: CVAuditMetrics;
    suggestions: AIEnhancementSuggestion[];
  } {
    const suggestions: AIEnhancementSuggestion[] = [];

    let atsScore = 82;
    let actionScore = 78;
    let impactScore = 75;
    let regionalScore = 85;

    // Check Summary
    if (!resume.summary.includes('%') && !resume.summary.includes('$') && !resume.summary.includes('reduced') && !resume.summary.includes('scaled')) {
      suggestions.push({
        id: 'sug-summary-metrics',
        category: 'summary',
        title: 'Inject High-ROI Quantifiable Metrics into Executive Summary',
        reason: 'Hiring managers and ATS filters prioritize candidates who state tangible business impact and scale in the opening 3 lines.',
        suggestedText: 'Results-driven technologist with verified expertise in high-performance distributed systems and self-hosted AI architecture. Proven track record of scaling offline-first PWA applications to 150k+ active learners while reducing cloud inference overhead by 40%.',
        applied: false
      });
      atsScore -= 5;
      impactScore -= 10;
    }

    // Check Action Verbs in Experiences
    const firstExp = resume.experiences[0];
    if (firstExp && firstExp.achievements.length > 0) {
      const hasWeakVerb = firstExp.achievements.some((a) => /^(helped|worked on|responsible for|assisted)/i.test(a));
      if (hasWeakVerb || firstExp.achievements.length < 3) {
        suggestions.push({
          id: 'sug-exp-power-verbs',
          category: 'experience',
          title: 'Upgrade Work Experience with Executive Action Verbs',
          reason: 'Replace passive phrases ("worked on", "helped") with authoritative engineering action verbs ("Architected", "Spearheaded", "Benchmarked").',
          suggestedText: 'Spearheaded full-stack architectural redesign utilizing NestJS microservices and PostgreSQL 17, slashing p95 latency from 240ms to 58ms across 50,000 daily queries.',
          sectionIndex: 0,
          itemIndex: 0,
          applied: false
        });
        actionScore -= 12;
      }
    }

    // Regional Compliance Check
    if (resume.targetRegion === 'US' && resume.showPhoto) {
      suggestions.push({
        id: 'sug-us-photo',
        category: 'regional',
        title: 'US Compliance: Disable Profile Picture for ATS Equal Opportunity Screening',
        reason: 'Most US corporate applicant tracking systems and legal departments reject resumes with photos to avoid EEOC liability.',
        suggestedText: 'Turn off photo display on US Resume layout to maintain 100% US corporate compliance.',
        applied: false
      });
      regionalScore -= 15;
    } else if (resume.targetRegion === 'Europe' && !resume.languages.some((l) => l.cefrLevel)) {
      suggestions.push({
        id: 'sug-eu-cefr',
        category: 'regional',
        title: 'European Format: Standardize Languages into CEFR Levels (A1–C2)',
        reason: 'Europass and EU employers expect standard Common European Framework of Reference for Languages (CEFR) grading.',
        suggestedText: 'English (C2 Proficient), Spanish (B2 Independent), French (A2 Basic).',
        applied: false
      });
      regionalScore -= 10;
    }

    // Skills Taxonomy Check
    if (resume.skills.length < 8) {
      suggestions.push({
        id: 'sug-skills-expansion',
        category: 'skills',
        title: 'Expand Technical Skills with High-Demand Market Keywords',
        reason: 'ATS scanners search for exact matches across databases, testing frameworks, and cloud orchestration.',
        suggestedText: 'Docker Compose, PostgreSQL 17, GraphQL, Redis Caching, Jest / Vitest, CI/CD GitHub Actions',
        applied: false
      });
      atsScore -= 8;
    }

    const overallScore = Math.min(98, Math.round((atsScore + actionScore + impactScore + regionalScore) / 4));

    return {
      metrics: {
        overallScore,
        atsReadability: atsScore,
        actionVerbStrength: actionScore,
        quantifiedImpactScore: impactScore,
        regionalComplianceScore: regionalScore
      },
      suggestions
    };
  }

  /**
   * Applies an AI enhancement to the resume.
   */
  public static applyEnhancement(resume: EnhancedResumeData, suggestion: AIEnhancementSuggestion): EnhancedResumeData {
    const updated = { ...resume };

    switch (suggestion.category) {
      case 'summary':
        updated.summary = suggestion.suggestedText;
        break;

      case 'experience':
        if (updated.experiences.length > 0) {
          const expIdx = suggestion.sectionIndex ?? 0;
          const currentExp = { ...updated.experiences[expIdx] };
          currentExp.achievements = [suggestion.suggestedText, ...currentExp.achievements.slice(1)];
          updated.experiences = [
            ...updated.experiences.slice(0, expIdx),
            currentExp,
            ...updated.experiences.slice(expIdx + 1)
          ];
        }
        break;

      case 'regional':
        if (updated.targetRegion === 'US') {
          updated.showPhoto = false;
        } else if (updated.targetRegion === 'Europe' || updated.targetRegion === 'Gulf') {
          updated.showPhoto = true;
        }
        break;

      case 'skills':
        const newSkills = suggestion.suggestedText.split(',').map((s) => s.trim());
        const combined = Array.from(new Set([...updated.skills, ...newSkills]));
        updated.skills = combined;
        break;
    }

    return updated;
  }

  /**
   * Applies all pending AI suggestions in one click.
   */
  public static applyAllEnhancements(
    resume: EnhancedResumeData,
    suggestions: AIEnhancementSuggestion[]
  ): EnhancedResumeData {
    let current = { ...resume };
    for (const sug of suggestions) {
      current = this.applyEnhancement(current, sug);
    }
    return current;
  }

  private static convertToBritishEnglish(str: string): string {
    return str
      .replace(/\boptimize\b/g, 'optimise')
      .replace(/\boptimized\b/g, 'optimised')
      .replace(/\boptimizing\b/g, 'optimising')
      .replace(/\banalyze\b/g, 'analyse')
      .replace(/\banalyzed\b/g, 'analysed')
      .replace(/\bspecialize\b/g, 'specialise')
      .replace(/\bspecialized\b/g, 'specialised')
      .replace(/\bprogram\b/g, 'programme')
      .replace(/\bcenter\b/g, 'centre');
  }

  private static convertToAmericanEnglish(str: string): string {
    return str
      .replace(/\boptimise\b/g, 'optimize')
      .replace(/\boptimised\b/g, 'optimized')
      .replace(/\banalyse\b/g, 'analyze')
      .replace(/\banalysed\b/g, 'analyzed')
      .replace(/\bspecialise\b/g, 'specialize')
      .replace(/\bspecialised\b/g, 'specialized')
      .replace(/\bprogramme\b/g, 'program')
      .replace(/\bcentre\b/g, 'center');
  }
}
