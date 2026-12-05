import assert from 'node:assert/strict';
import * as htmlParser from 'next/dist/compiled/node-html-parser/index.js';
import { memberAlternateName, memberResources } from '../src/data/content.ts';
import { recordAnchor, relatedRecords } from '../src/data/records.ts';

export function verifyMemberCards(html, snapshot) {
  const parse = htmlParser.parse ?? htmlParser.default.parse;
  const page = parse(html);
  const groups = Map.groupBy(snapshot.people, person => person.role);
  const sections = page.querySelectorAll('[data-record-group]');
  assert.deepEqual(sections.map(section => section.querySelector('h2')?.text), [...groups.keys()], 'Member role order');
  const members = [...groups.values()].flat();
  const cards = page.querySelectorAll('[data-record]');
  assert.deepEqual(cards.map(card => card.id), members.map(person => recordAnchor(person.id)), 'Member IDs and order');
  for (const section of sections) {
    assert.deepEqual(section.querySelectorAll('[data-record]').map(card => card.id),
      groups.get(section.querySelector('h2').text).map(person => recordAnchor(person.id)), 'Members under each role');
  }
  for (const [index, person] of members.entries()) {
    const card = cards[index];
    const heading = card.querySelector('h3');
    const alternate = memberAlternateName(person.name, person.alternateName);
    assert.equal(heading?.text, person.name, person.id);
    assert.equal(heading.parentNode.querySelector('p')?.text, alternate, person.id);
    assert.deepEqual(card.querySelectorAll('dd').map(node => node.text), [person.studentId, person.nationality].filter(Boolean), person.id);
    assert.equal(card.querySelector('h4 + p')?.text, person.interests, person.id);
    assert.deepEqual(card.querySelectorAll('[aria-label="Skills"] li').map(node => node.text), [...new Set(person.skills)], person.id);
    const links = relatedRecords(snapshot, person.id).flatMap(group => group.records.map(({ label, href }) => [label, href]));
    if (person.email) links.push([person.email, 'mailto:' + person.email]);
    links.push(...memberResources(person).map(({ label, href }) => [label, href]));
    assert.deepEqual(card.querySelectorAll('a').map(link => [link.text, link.getAttribute('href')]), links, person.id);
    const image = card.querySelector('img');
    assert.equal(image?.getAttribute('src'), person.photo?.src, person.id);
    assert.equal(image?.getAttribute('alt'), person.photo?.alt, person.id);
    assert.equal(card.querySelector('span[aria-hidden="true"]')?.text, person.initials || Array.from(person.name)[0], person.id);
  }
}
